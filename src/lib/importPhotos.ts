import { parseNbaId } from '@/lib/photos'
import { canonTeam } from '@/lib/teams'
import type { Player } from '@/types'

const strip = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const COLS: Record<string, string> = {
  nome: 'name', name: 'name',
  time: 'team', team: 'team',
  id: 'id', nba_id: 'id', link: 'id', url: 'id', foto: 'id',
}

export function photosTemplate(players: Player[]): string {
  const lines = players.filter((p) => p.active).map((p) => `${p.name};${p.nba_team};${p.nba_id ?? ''}`)
  return ['nome;time;id', ...lines].join('\n')
}

export function parsePhotoIds(text: string, players: Player[]) {
  const rows: { player_id: string; nba_id: number }[] = []
  const errors: string[] = []
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { rows, errors: ['Cole o cabeçalho e ao menos uma linha de jogador.'] }

  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ','
  const header = lines[0].split(sep).map((h) => COLS[strip(h)] ?? '')
  if (!['name', 'team', 'id'].every((k) => header.includes(k))) {
    return { rows, errors: ['Cabeçalho inválido. Use: nome;time;id'] }
  }

  const index = new Map(players.map((p) => [`${strip(p.name)}|${p.nba_team}`, p.id]))
  lines.slice(1).forEach((line, i) => {
    const cells = line.split(sep).map((c) => c.trim())
    const get = (k: string) => cells[header.indexOf(k)] ?? ''
    const raw = get('id')
    if (!raw) return
    const team = canonTeam(get('team'))
    const playerId = index.get(`${strip(get('name'))}|${team}`)
    if (!playerId) {
      errors.push(`Linha ${i + 2}: ${get('name')} (${team}) não está no pool.`)
      return
    }
    const id = parseNbaId(raw)
    if (!id) {
      errors.push(`Linha ${i + 2}: ID inválido para ${get('name')}.`)
      return
    }
    rows.push({ player_id: playerId, nba_id: id })
  })
  return { rows, errors }
}
