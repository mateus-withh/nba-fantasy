import { useState } from 'react'
import { pct, summarize } from '@/lib/shooting'
import type { GameExtras, Pair } from '@/lib/shooting'

const dec = (n: number | null | undefined, d = 1) =>
  n == null ? '–' : n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const pair = (p: Pair | null) => (p ? `${p.m}/${p.a}` : '–')
const pctText = (p: Pair | null) => {
  const v = pct(p)
  return v == null ? '' : `${dec(v, 1)}%`
}
const cell = (m: number | null, a: number | null) => (m == null || a == null ? '–' : `${m}/${a}`)

type Range = 5 | 0

/** Minutos, arremessos e regularidade. Só aparece quando há jogos lançados. */
export default function PlayerShooting({ logs, bare = false }: { logs: GameExtras[]; bare?: boolean }) {
  const [range, setRange] = useState<Range>(5)
  if (logs.length === 0) return null

  const list = range === 5 ? logs.slice(0, 5) : logs
  const s = summarize(list)
  const hasData = logs.some((l) => l.minutes != null || l.fga != null || l.fg3a != null || l.fta != null)

  const tiles: { label: string; value: string; sub?: string }[] = [
    { label: 'Minutos por jogo', value: dec(s.mpg, 1), sub: s.startsOf ? `titular em ${s.starts} de ${s.startsOf}` : undefined },
    { label: 'Arremessos de quadra', value: pair(s.fg), sub: pctText(s.fg) },
    { label: 'Bolas de 3', value: pair(s.fg3), sub: pctText(s.fg3) },
    { label: 'Lances livres', value: pair(s.ft), sub: pctText(s.ft) },
    { label: 'Faltas por jogo', value: dec(s.fpg, 1) },
    { label: 'Fantasy por minuto', value: dec(s.fpm, 2) },
    { label: 'Pior e melhor jogo', value: s.floor == null ? '–' : `${dec(s.floor, 1)} a ${dec(s.ceil, 1)}`, sub: 'fantasy' },
    { label: 'Jogos com esses dados', value: `${s.withData} de ${s.games}`, sub: 'minutos e arremessos' },
  ]

  const Wrap = bare ? 'div' : 'section'
  return (
    <Wrap className={bare ? 'pt-4' : 'card p-5'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-xl">Minutos, arremessos e regularidade</h3>
        <div role="tablist" aria-label="Período" className="flex gap-1 text-sm">
          {([[5, 'Últimos 5'], [0, 'Temporada']] as const).map(([v, label]) => (
            <button
              key={v}
              role="tab"
              aria-selected={range === v}
              onClick={() => setRange(v)}
              className={`rounded-full border px-3 py-1 font-medium ${range === v ? 'border-accent bg-white/15' : 'border-line text-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!hasData && (
        <p className="mt-3 text-sm text-muted">
          Ainda não há minutos e arremessos desse jogador. Eles aparecem nos jogos importados com as colunas novas.
        </p>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-line bg-white/[0.05] px-3 py-3 text-center">
            <dd className="num text-xl font-extrabold leading-tight">{t.value}</dd>
            <dt className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{t.label}</dt>
            {t.sub && <p className="mt-0.5 text-[11px] text-muted">{t.sub}</p>}
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted">
        {range === 5 ? `Últimos ${list.length} jogos lançados` : `Todos os ${list.length} jogos lançados`}. Os percentuais saem da
        soma dos arremessos. Esses números não mudam a pontuação, só ajudam a decidir.
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-muted">
              <th className="py-2 pr-3">Data</th>
              <th className="py-2 pr-3 text-right">MIN</th>
              <th className="py-2 pr-3 text-center">Tit.</th>
              <th className="py-2 pr-3 text-right">PTS</th>
              <th className="py-2 pr-3 text-right">Quadra</th>
              <th className="py-2 pr-3 text-right">3 pts</th>
              <th className="py-2 pr-3 text-right">LL</th>
              <th className="py-2 pr-3 text-right">PF</th>
              <th className="py-2 text-right">Fantasy</th>
            </tr>
          </thead>
          <tbody>
            {logs.slice(0, range === 5 ? 5 : 15).map((l) => (
              <tr key={l.game_date} className="border-b border-line">
                <td className="py-2 pr-3">{day(l.game_date)}</td>
                <td className="num py-2 pr-3 text-right">{l.minutes == null ? '–' : dec(l.minutes, 0)}</td>
                <td className="py-2 pr-3 text-center">{l.starter == null ? '–' : l.starter ? 'Sim' : 'Não'}</td>
                <td className="num py-2 pr-3 text-right">{l.points}</td>
                <td className="num py-2 pr-3 text-right">{cell(l.fgm, l.fga)}</td>
                <td className="num py-2 pr-3 text-right">{cell(l.fg3m, l.fg3a)}</td>
                <td className="num py-2 pr-3 text-right">{cell(l.ftm, l.fta)}</td>
                <td className="num py-2 pr-3 text-right">{l.fouls ?? '–'}</td>
                <td className="num py-2 text-right font-semibold">{dec(l.fantasy, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Wrap>
  )
}
