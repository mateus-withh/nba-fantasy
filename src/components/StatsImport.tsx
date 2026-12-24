import { useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { useRounds } from '@/store/rounds'
import { parseStats, statsTemplate, statsTemplateFull } from '@/lib/importStats'
import type { ExtraKey, GameStat } from '@/lib/importStats'
import { addDays, todayISO } from '@/lib/schedule'
import { useGames } from '@/store/games'
import { zonedTime } from '@/lib/market'
import type { Game } from '@/types'

const dec = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const br = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR')

const BRT = 'America/Sao_Paulo'
type Dated = GameStat & { game_date: string }

export default function StatsImport({ roundId }: { roundId: string }) {
  const players = usePlayers((s) => s.players)
  const profiles = useRoster((s) => s.profiles)
  const round = useRounds((s) => s.rounds.find((r) => r.id === roundId))
  const owners = useRounds((s) => s.owners)
  const saveDated = useRounds((s) => s.saveDated)
  const games = useGames((s) => s.games)
  const tz = useGames((s) => s.tz)

  const first = round?.starts_on ?? ''
  const last = round ? addDays(round.starts_on, 6) : ''
  const today = todayISO()
  const [manual, setManual] = useState(false)
  const [date, setDate] = useState(round && today >= first && today <= last ? today : first)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [touched, setTouched] = useState(false)
  const [preview, setPreview] = useState<Dated[] | null>(null)
  const [replacing, setReplacing] = useState<string[]>([])
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [extras, setExtras] = useState<ExtraKey[]>([])
  const [done, setDone] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  const teamOf = (id: string) => players.find((p) => p.id === id)?.nba_team
  const startOf = (g: Game) => (g.tipoff ? zonedTime(g.game_date, g.tipoff.slice(0, 5), tz) : null)
  const roundGames = games
    .filter((g) => g.game_date >= first && g.game_date <= last)
    .sort((a, b) => (startOf(a)?.getTime() ?? 0) - (startOf(b)?.getTime() ?? 0) || a.game_date.localeCompare(b.game_date))
  const logged = (g: Game) =>
    owners.some((o) => o.game_date === g.game_date && [g.home, g.away].includes(teamOf(o.player_id) ?? ''))
  const started = (g: Game) => {
    const at = startOf(g)
    return at ? at.getTime() <= Date.now() : g.game_date <= today
  }
  const missing = () => new Set(roundGames.filter((g) => started(g) && !logged(g)).map((g) => g.id))
  const when = (g: Game) => {
    const at = startOf(g)
    if (!at) return `dia NBA ${br(g.game_date)}`
    const d = at.toLocaleDateString('pt-BR', { timeZone: BRT, weekday: 'short', day: '2-digit', month: '2-digit' })
    const h = at.toLocaleTimeString('pt-BR', { timeZone: BRT, hour: '2-digit', minute: '2-digit' })
    return `${d} ${h} em Brasília · dia NBA ${br(g.game_date)}`
  }

  // Primeira vez com o calendário carregado: já marca os jogos que começaram e ainda não têm estatística
  useEffect(() => {
    if (!touched && roundGames.length > 0) setPicked(missing())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundGames.length, owners.length])

  function toggle(id: string) {
    setTouched(true)
    setPreview(null)
    setPicked((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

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
    setReplacing([])

    // De onde vem a data de cada linha: do jogo marcado (padrão) ou do dia escolhido à mão
    const teamGame = new Map<string, Game>()
    if (manual) {
      if (!date || date < first || date > last) {
        return setErrors([`Escolha uma data dentro da rodada (${br(first)} a ${br(last)}).`])
      }
    } else {
      const chosen = roundGames.filter((g) => picked.has(g.id))
      if (!chosen.length) return setErrors(['Marque na lista o jogo (ou os jogos) que você vai importar.'])
      const dup = new Set<string>()
      for (const g of chosen) {
        for (const t of [g.home, g.away]) {
          if (teamGame.has(t)) dup.add(t)
          else teamGame.set(t, g)
        }
      }
      if (dup.size) {
        return setErrors([`${[...dup].join(', ')} aparece em mais de um jogo marcado. Importe um jogo de cada vez.`])
      }
    }

    const { rows, errors, warnings, extras } = parseStats(text, players)
    setErrors(errors)
    setWarnings(warnings)
    setExtras(extras)
    if (errors.length || !rows.length) {
      if (!errors.length) setErrors(['Nenhuma linha com estatísticas para importar.'])
      return
    }

    const dated: Dated[] = []
    const wrong: string[] = []
    for (const r of rows) {
      if (manual) {
        dated.push({ ...r, game_date: date })
        continue
      }
      const p = players.find((x) => x.id === r.player_id)
      const g = p ? teamGame.get(p.nba_team) : undefined
      if (!p || !g) wrong.push(`${p?.name ?? r.player_id} (${p?.nba_team ?? '?'}): o jogo desse time não está marcado na lista.`)
      else dated.push({ ...r, game_date: g.game_date })
    }
    if (wrong.length) {
      return setErrors([...wrong, 'Marque o jogo certo na lista, ou tire do arquivo os jogadores de jogos que você não marcou.'])
    }

    // Jogadores que já têm jogo lançado nesse dia: o novo jogo substitui o antigo
    const had = new Set(owners.map((o) => `${o.player_id}|${o.game_date}`))
    setReplacing(dated.filter((r) => had.has(`${r.player_id}|${r.game_date}`)).map((r) => players.find((p) => p.id === r.player_id)?.name ?? r.player_id))
    setPreview(dated)
  }

  async function confirm() {
    if (!preview) return
    setBusy(true)
    const err = await saveDated(preview)
    setBusy(false)
    if (err) return setErrors([err])

    // Quem levou os pontos (calculado pelo banco, pelo horário de cada jogo)
    const keys = new Set(preview.map((r) => `${r.player_id}|${r.game_date}`))
    const day = useRounds.getState().owners.filter((o) => keys.has(`${o.player_id}|${o.game_date}`))
    const dates = [...new Set(preview.map((r) => r.game_date))].sort().map(br).join(', ')
    const lines = profiles.map((p) => {
      const mine = day.filter((o) => o.user_id === p.id)
      return `${p.display_name}: ${dec(mine.reduce((sum, o) => sum + o.fantasy, 0))} pts em ${mine.length} ${mine.length === 1 ? 'jogador' : 'jogadores'}`
    })
    const free = day.filter((o) => !o.user_id).length
    setDone([`${preview.length} jogos lançados (dia NBA ${dates}).`, ...lines, `Sem dono na hora do jogo: ${free}.`])
    setPreview(null)
    setText('')
  }

  const name = (id: string) => players.find((p) => p.id === id)?.name ?? id
  const already = owners.filter((o) => o.game_date === date).length

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>
        Marque o jogo (ou os jogos) que você vai importar, baixe o modelo, preencha com as estatísticas (jogos = 1) e cole de
        volta aqui. O app usa sozinho a data NBA de cada jogo, então não tem como errar o dia. Linhas zeradas são
        ignoradas. Cada jogo pontua para quem era dono do jogador na hora em que ele começou.
      </p>
      {!manual ? (
        <div className="rounded-xl border border-line p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">Jogos da rodada</p>
            <button
              type="button"
              className="link text-xs"
              onClick={() => {
                setTouched(true)
                setPreview(null)
                setPicked(missing())
              }}
            >
              Marcar os que já começaram e faltam lançar
            </button>
          </div>
          {roundGames.length === 0 ? (
            <p className="mt-2 text-xs text-muted">O calendário não tem jogos nessa rodada. Use &quot;escolher o dia à mão&quot;.</p>
          ) : (
            <ul className="mt-2 max-h-64 space-y-1 overflow-auto">
              {roundGames.map((g) => (
                <li key={g.id}>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={picked.has(g.id)} onChange={() => toggle(g.id)} />
                    <span>
                      <b>
                        {g.away} @ {g.home}
                      </b>{' '}
                      <span className="text-xs text-muted">{when(g)}</span>
                      {logged(g) && <span className="ml-1 text-xs text-up">já lançado</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="link mt-2 text-xs" onClick={() => { setManual(true); setPreview(null) }}>
            O jogo não está na lista? Escolher o dia à mão
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-line p-3">
          <label className="block">
            Dia dos jogos (data NBA, horário de Nova York)
            <input
              type="date"
              className="input mt-1"
              min={first}
              max={last}
              value={date}
              onChange={(e) => { setDate(e.target.value); setPreview(null) }}
            />
          </label>
          <p className="mt-2 text-xs text-muted">
            Atenção: jogo que começa de madrugada em Brasília pertence ao dia anterior da NBA.
          </p>
          <button type="button" className="link mt-2 text-xs" onClick={() => { setManual(false); setPreview(null) }}>
            Voltar para a lista de jogos
          </button>
          {already > 0 && (
            <p className="mt-2">
              Esse dia já tem {already} {already === 1 ? 'jogo lançado' : 'jogos lançados'}. Subir o mesmo jogador de novo
              substitui o jogo (não soma em dobro).
            </p>
          )}
        </div>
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
            {preview.length} jogos. Confira:
          </p>
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left">
                  <th>Jogador</th><th>Dia NBA</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>TOV</th>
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
                  <tr key={`${r.player_id}|${r.game_date}`}>
                    <td>{name(r.player_id)}</td>
                    <td>{br(r.game_date)}</td>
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
          {replacing.length > 0 && (
            <div role="alert" className="font-medium">
              <p>
                {replacing.length} {replacing.length === 1 ? 'jogador já tem' : 'jogadores já têm'} jogo lançado no mesmo dia e
                o jogo antigo será SUBSTITUÍDO: {replacing.slice(0, 8).join(', ')}
                {replacing.length > 8 ? ` e mais ${replacing.length - 8}` : ''}.
              </p>
              <p className="text-xs">
                Se esse for outro jogo, e não o mesmo de novo, volte e confira se marcou o jogo certo.
              </p>
            </div>
          )}
          <button onClick={() => void confirm()} disabled={busy} className="btn">
            {replacing.length > 0 ? 'Substituir e importar' : 'Confirmar importação'}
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
