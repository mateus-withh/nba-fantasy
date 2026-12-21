import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import { parseStats, statsTemplate, statsTemplateFull } from '@/lib/importStats'
import type { ExtraKey, GameStat } from '@/lib/importStats'
import { addDays, todayISO } from '@/lib/schedule'

const dec = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const br = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR')

export default function StatsImport({ roundId }: { roundId: string }) {
  const players = usePlayers((s) => s.players)
  const profiles = useRoster((s) => s.profiles)
  const round = useRounds((s) => s.rounds.find((r) => r.id === roundId))
  const owners = useRounds((s) => s.owners)
  const saveGames = useRounds((s) => s.saveGames)

  const first = round?.starts_on ?? ''
  const last = round ? addDays(round.starts_on, 6) : ''
  const today = todayISO()
  const [date, setDate] = useState(round && today >= first && today <= last ? today : first)
  const [preview, setPreview] = useState<GameStat[] | null>(null)
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [extras, setExtras] = useState<ExtraKey[]>([])
  const [done, setDone] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  function download(full = false) {
    const blob = new Blob([(full ? statsTemplateFull : statsTemplate)(players)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = full ? 'modelo-estatisticas-completo.csv' : 'modelo-estatisticas.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }

  function check() {
    setDone(null)
    setPreview(null)
    setWarnings([])
    if (!date || date < first || date > last) {
      return setErrors([`Escolha uma data dentro da rodada (${br(first)} a ${br(last)}).`])
    }
    const { rows, errors, warnings, extras } = parseStats(text, players)
    setErrors(errors)
    setWarnings(warnings)
    setExtras(extras)
    if (errors.length || !rows.length) {
      if (!errors.length) setErrors(['Nenhuma linha com estatísticas para importar.'])
      return
    }
    setPreview(rows)
  }

  async function confirm() {
    if (!preview) return
    setBusy(true)
    const err = await saveGames(date, preview)
    setBusy(false)
    if (err) return setErrors([err])

    // Quem levou os pontos desse dia (calculado pelo banco, pelo horário de cada jogo)
    const ids = new Set(preview.map((r) => r.player_id))
    const day = useRounds.getState().owners.filter((o) => o.game_date === date && ids.has(o.player_id))
    const lines = profiles.map((p) => {
      const mine = day.filter((o) => o.user_id === p.id)
      return `${p.display_name}: ${dec(mine.reduce((sum, o) => sum + o.fantasy, 0))} pts em ${mine.length} ${mine.length === 1 ? 'jogador' : 'jogadores'}`
    })
    const free = day.filter((o) => !o.user_id).length
    setDone([`${br(date)}: ${preview.length} jogos lançados.`, ...lines, `Sem dono na hora do jogo: ${free}.`])
    setPreview(null)
    setText('')
  }

  const name = (id: string) => players.find((p) => p.id === id)?.name ?? id
  const already = owners.filter((o) => o.game_date === date).length

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>
        Escolha o dia dos jogos, baixe o modelo, preencha com as estatísticas daquele dia (jogos = 1) e cole de volta
        aqui. Linhas zeradas são ignoradas. Cada jogo pontua para quem era dono do jogador na hora em que ele começou.
      </p>
      <label className="block">
        Dia dos jogos
        <input
          type="date"
          className="input mt-1"
          min={first}
          max={last}
          value={date}
          onChange={(e) => { setDate(e.target.value); setPreview(null) }}
        />
      </label>
      {already > 0 && (
        <p>
          Esse dia já tem {already} {already === 1 ? 'jogo lançado' : 'jogos lançados'}. Subir o mesmo jogador de novo
          substitui o jogo (não soma em dobro).
        </p>
      )}
      <div className="flex flex-wrap gap-4">
        <button type="button" onClick={() => download()} className="link">
          Baixar modelo
        </button>
        <button type="button" onClick={() => download(true)} className="link">
          Baixar modelo completo (minutos, arremessos, faltas)
        </button>
      </div>
      <p className="text-muted">
        As colunas extras são opcionais: min, titular, fgm, fga, 3pm, 3pa, ftm, fta, pf (ou &quot;fg&quot;, &quot;3p&quot;,
        &quot;ft&quot; como 5-10). Bolas de 3 convertidas liberam o bônus de +0,5 e os bônus de duplo-duplo e triplo-duplo
        valem em jogos a partir da data configurada.
      </p>
      <div>
        <input type="file" accept=".csv,.txt" onChange={onFile} />
      </div>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setPreview(null) }}
        rows={6}
        className="input font-mono text-xs"
        placeholder={'nome;time;jogos;pts;reb;ast;stl;blk;tov  (+ min;titular;fgm;fga;3pm;3pa;ftm;fta;pf)'}
      />
      <button onClick={check} disabled={busy} className="btn">
        Conferir antes de importar
      </button>
      {preview && (
        <div className="space-y-2">
          <p className="font-medium">
            {preview.length} jogos em {br(date)}. Confira:
          </p>
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left">
                  <th>Jogador</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>TOV</th>
                  {extras.includes('minutes') && <th>MIN</th>}
                  {extras.includes('starter') && <th>Tit.</th>}
                  {extras.includes('fgm') && <th>FG</th>}
                  {extras.includes('fg3m') && <th>3P</th>}
                  {extras.includes('ftm') && <th>LL</th>}
                  {extras.includes('fouls') && <th>PF</th>}
                </tr>
              </thead>
              <tbody>
                {preview.map((r) => (
                  <tr key={r.player_id}>
                    <td>{name(r.player_id)}</td>
                    <td>{r.points}</td><td>{r.rebounds}</td><td>{r.assists}</td>
                    <td>{r.steals}</td><td>{r.blocks}</td><td>{r.turnovers}</td>
                    {extras.includes('minutes') && <td>{r.minutes ?? '–'}</td>}
                    {extras.includes('starter') && <td>{r.starter == null ? '–' : r.starter ? 'sim' : 'não'}</td>}
                    {extras.includes('fgm') && <td>{r.fgm ?? '–'}/{r.fga ?? '–'}</td>}
                    {extras.includes('fg3m') && <td>{r.fg3m ?? '–'}/{r.fg3a ?? '–'}</td>}
                    {extras.includes('ftm') && <td>{r.ftm ?? '–'}/{r.fta ?? '–'}</td>}
                    {extras.includes('fouls') && <td>{r.fouls ?? '–'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {warnings.length > 0 && (
            <div role="status" className="font-medium">
              <p>Avisos (não bloqueiam a importação):</p>
              <ul className="list-disc pl-5">
                {warnings.slice(0, 6).map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
              {warnings.length > 6 && <p>…e mais {warnings.length - 6}.</p>}
            </div>
          )}
          <button onClick={() => void confirm()} disabled={busy} className="btn">
            Confirmar importação
          </button>
        </div>
      )}
      {errors.length > 0 && (
        <div role="alert" className="font-medium">
          <p>Corrija estes itens e tente de novo:</p>
          <ul className="list-disc pl-5">
            {errors.slice(0, 8).map((er) => (
              <li key={er}>{er}</li>
            ))}
          </ul>
          {errors.length > 8 && <p>…e mais {errors.length - 8}.</p>}
        </div>
      )}
      {done && (
        <ul className="font-medium">
          {done.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
