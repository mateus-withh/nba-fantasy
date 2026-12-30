import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useTeams } from '@/store/teams'
import { canonTeam, teamInfo } from '@/lib/teams'
import type { Player } from '@/types'

interface Row {
  player: Player
  team: string
  note: string
}

const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

const COLS: Record<string, string> = {
  jogador: 'name', nome: 'name', player: 'name', name: 'name',
  novo_time: 'to', para: 'to', destino: 'to', time_novo: 'to', to: 'to', time: 'to',
  time_atual: 'from', de: 'from', origem: 'from', from: 'from',
  obs: 'note', nota: 'note', trade: 'note', observacao: 'note', note: 'note',
}

export const transferTemplate = () =>
  ['jogador;novo_time;obs', 'Nome do Jogador;LAL;Trade LAL x BOS', 'Outro Jogador;BOS;Trade LAL x BOS'].join('\n')

function parse(text: string, players: Player[]): { rows: Row[]; errors: string[]; skipped: string[] } {
  const rows: Row[] = []
  const errors: string[] = []
  const skipped: string[] = [] // jogador fora do app ou que já está no time: só ignora, não trava
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { rows, errors: ['Cole o cabeçalho e ao menos uma linha.'], skipped }
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ','
  const header = lines[0].split(sep).map((h) => COLS[strip(h).replace(/\s+/g, '_')] ?? '')
  if (!header.includes('name') || !header.includes('to')) {
    return { rows, errors: ['Cabeçalho inválido. Use: jogador;novo_time;obs'], skipped }
  }
  const seen = new Set<string>()
  lines.slice(1).forEach((line, i) => {
    const n = i + 2
    const cells = line.split(sep).map((c) => c.trim())
    const get = (k: string) => cells[header.indexOf(k)] ?? ''
    const name = get('name')
    const to = canonTeam(get('to'))
    const from = canonTeam(get('from'))
    let found = players.filter((p) => strip(p.name) === strip(name))
    if (found.length > 1 && from) found = found.filter((p) => p.nba_team === from)
    if (found.length === 0) {
      return void (name ? skipped.push(`${name}: não está no app`) : errors.push(`Linha ${n}: jogador sem nome.`))
    }
    if (found.length > 1) {
      return void errors.push(`Linha ${n}: ${name} existe em mais de um time. Adicione a coluna time_atual.`)
    }
    const player = found[0]
    if (!teamInfo(to)) return void errors.push(`Linha ${n}: time desconhecido (${get('to') || 'vazio'}).`)
    if (player.nba_team === to) return void skipped.push(`${player.name}: já está em ${to}`)
    if (seen.has(player.id)) return void errors.push(`Linha ${n}: ${player.name} aparece mais de uma vez.`)
    seen.add(player.id)
    rows.push({ player, team: to, note: get('note') })
  })
  return { rows, errors, skipped }
}

export default function TransferImport() {
  const players = usePlayers((s) => s.players)
  const transferMany = useTeams((s) => s.transferMany)
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function download() {
    const blob = new Blob([transferTemplate()], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'modelo-transferencias.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }

  function check() {
    setDone(null)
    const res = parse(text, players)
    setSkipped(res.skipped)
    setErrors(res.errors)
    setRows(res.errors.length || !res.rows.length ? null : res.rows)
    if (!res.errors.length && !res.rows.length) setErrors(['Nenhuma transferência nova: todos os jogadores já estão no time certo ou não estão no app.'])
  }

  async function confirm() {
    if (!rows) return
    setBusy(true)
    const res = await transferMany(rows.map((r) => ({ player_id: r.player.id, team: r.team, note: r.note })))
    setBusy(false)
    if (res.error) return setErrors([res.error])
    setDone(`${res.count} ${res.count === 1 ? 'transferência registrada' : 'transferências registradas'}.`)
    setRows(null)
    setText('')
    setErrors([])
  }

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>
        Cole uma linha por jogador que mudou de time: <code>jogador;novo_time;obs</code>. Em uma trade, coloque o mesmo
        texto na coluna obs de todos os envolvidos. Se dois jogadores tiverem o mesmo nome, adicione a coluna{' '}
        <code>time_atual</code>. Jogador que não está no app, ou que já está no time novo, é ignorado e aparece numa lista. Tudo é registrado de uma vez; se alguma linha tiver erro, nada é alterado.
      </p>
      <button type="button" onClick={download} className="link">
        Baixar modelo
      </button>
      <div>
        <input type="file" accept=".csv,.txt" onChange={onFile} />
      </div>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setRows(null) }}
        rows={5}
        className="input font-mono text-xs"
        placeholder="jogador;novo_time;obs"
      />
      <button onClick={check} disabled={busy} className="btn">
        Conferir antes de importar
      </button>
      {skipped.length > 0 && !errors.length && (
        <div className="text-muted">
          <p>Ignorados ({skipped.length}), não entram na importação:</p>
          <ul className="list-disc pl-5">
            {skipped.slice(0, 12).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {skipped.length > 12 && <p>…e mais {skipped.length - 12}.</p>}
        </div>
      )}
      {rows && (
        <div className="space-y-2">
          <p className="font-medium">{rows.length} {rows.length === 1 ? 'transferência' : 'transferências'}. Confira:</p>
          <ul className="max-h-64 overflow-auto">
            {rows.map((r) => (
              <li key={r.player.id} className="border-b border-line py-1">
                {r.player.name}: {r.player.nba_team} → {r.team}
                {r.note && <span className="text-muted"> · {r.note}</span>}
              </li>
            ))}
          </ul>
          <button onClick={() => void confirm()} disabled={busy} className="btn">
            Confirmar transferências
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
      {done && <p className="font-medium">{done}</p>}
    </div>
  )
}
