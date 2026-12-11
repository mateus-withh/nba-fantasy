import { useState } from 'react'
import { marketState, marketText, marketWindows } from '@/lib/market'
import type { MarketMode } from '@/lib/market'
import { useGames, useMarket } from '@/store/games'

const OPTIONS: { value: MarketMode; label: string; hint: string }[] = [
  { value: 'auto', label: 'Automático', hint: 'Pelo calendário: fecha no 1º jogo do dia e reabre 3h depois do início do último.' },
  { value: 'open', label: 'Aberto', hint: 'Mercado aberto até você mudar, ignorando o calendário.' },
  { value: 'closed', label: 'Fechado', hint: 'Mercado fechado até você mudar, ignorando o calendário.' },
]

const when = (d: Date) =>
  d.toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export default function MarketControl() {
  const { games, tz, mode, setMode } = useGames()
  const market = useMarket()
  const [error, setError] = useState<string | null>(null)

  const now = new Date()
  const byCalendar = marketState(games, tz, now, 'auto')
  const nearby = marketWindows(games, tz).filter((w) => w.end.getTime() > now.getTime() - 24 * 3600_000).slice(0, 4)

  async function change(next: MarketMode) {
    setError(null)
    setError(await setMode(next))
  }

  return (
    <section className="card mt-8 p-5">
      <h2 className="font-display text-2xl">Mercado</h2>
      <p className="mt-1 text-sm text-muted">Agora: {marketText(market)}.</p>
      <div className="mt-3 space-y-2 text-sm" role="radiogroup" aria-label="Modo do mercado">
        {OPTIONS.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-start gap-3">
            <input
              type="radio"
              name="market-mode"
              className="mt-1"
              checked={mode === o.value}
              onChange={() => void change(o.value)}
            />
            <span>
              <span className="font-semibold">{o.label}</span>
              <span className="block text-muted">{o.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium">
          {error}
        </p>
      )}
      <div className="mt-4 text-sm">
        <p className="font-semibold">O que o calendário diz (seu horário local)</p>
        <p className="text-muted">Pelo calendário, agora o mercado estaria {byCalendar.open ? 'aberto' : 'fechado'}.</p>
        {nearby.length === 0 ? (
          <p className="mt-1">Nenhum jogo com horário nos próximos dias: o mercado automático fica aberto.</p>
        ) : (
          <ul className="mt-1">
            {nearby.map((w) => (
              <li key={w.start.toISOString()} className="border-b border-line py-1">
                {w.games} {w.games === 1 ? 'jogo' : 'jogos'}: fecha {when(w.start)}, reabre {when(w.end)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
