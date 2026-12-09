import { canonTeam } from '@/lib/teams'
import type { Player } from '@/types'

export interface StatInput {
  player_id: string
  games: number
  points: number
  rebounds: number
  assists: number
  steals: number
  blocks: number
  turnovers: number
}

export const STAT_FIELDS = [
  ['games', 'Jogos'],
  ['points', 'PTS'],
  ['rebounds', 'REB'],
  ['assists', 'AST'],
  ['steals', 'STL'],
  ['blocks', 'BLK'],
  ['turnovers', 'TOV'],
] as const

export type StatKey = (typeof STAT_FIELDS)[number][0]

const strip = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const COLS: Record<string, string> = {
  nome: 'name', name: 'name',
  time: 'team', team: 'team',
  jogos: 'games', games: 'games', gp: 'games',
  pts: 'points', points: 'points', pontos: 'points',
  reb: 'rebounds', rebounds: 'rebounds', rebotes: 'rebounds',
  ast: 'assists', assists: 'assists', assistencias: 'assists',
  stl: 'steals', steals: 'steals', roubos: 'steals',
  blk: 'blocks', blocks: 'blocks', bloqueios: 'blocks',
  tov: 'turnovers', turnovers: 'turnovers',
}

export function statsTemplate(players: Player[]): string {
  const lines = players
    .filter((p) => p.active)
    .map((p) => `${p.name};${p.nba_team};0;0;0;0;0;0;0`)
  return ['nome;time;jogos;pts;reb;ast;stl;blk;tov', ...lines].join('\n')
}

export function parseStats(text: string, players: Player[]): { rows: StatInput[]; errors: string[] } {
  const rows: StatInput[] = []
  const errors: string[] = []
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { rows, errors: ['Cole o cabeçalho e ao menos uma linha de jogador.'] }

  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ','
  const header = lines[0].split(sep).map((h) => COLS[strip(h)] ?? '')
  const needed = ['name', 'team', ...STAT_FIELDS.map(([k]) => k)]
  if (!needed.every((k) => header.includes(k))) {
    return { rows, errors: ['Cabeçalho inválido. Use: nome;time;jogos;pts;reb;ast;stl;blk;tov'] }
  }

  const index = new Map(players.map((p) => [`${strip(p.name)}|${p.nba_team}`, p.id]))
  const seen = new Set<string>()

  lines.slice(1).forEach((line, i) => {
    const n = i + 2
    const cells = line.split(sep).map((c) => c.trim())
    const get = (k: string) => cells[header.indexOf(k)] ?? ''
    const team = canonTeam(get('team'))
    const id = index.get(`${strip(get('name'))}|${team}`)
    if (!id) {
      errors.push(`Linha ${n}: ${get('name')} (${team}) não está no pool de jogadores.`)
      return
    }
    if (seen.has(id)) {
      errors.push(`Linha ${n}: ${get('name')} aparece repetido.`)
      return
    }

    const vals = {} as Record<StatKey, number>
    for (const [key, label] of STAT_FIELDS) {
      const v = Number(get(key))
      if (!Number.isInteger(v) || v < 0) {
        errors.push(`Linha ${n}: valor inválido em ${label} para ${get('name')}.`)
        return
      }
      vals[key] = v
    }

    if (Object.values(vals).every((v) => v === 0)) return
    if (vals.games === 0) {
      errors.push(`Linha ${n}: ${get('name')} tem estatísticas mas 0 jogos.`)
      return
    }
    seen.add(id)
    rows.push({ player_id: id, ...vals })
  })

  return { rows, errors }
}

type Totals = Record<StatKey, number>

export function mergeStats(rows: StatInput[], current: Array<{ player_id: string } & Partial<Totals>>): StatInput[] {
  const byId = new Map(current.map((c) => [c.player_id, c]))
  return rows.map((r) => {
    const c = byId.get(r.player_id)
    if (!c) return r
    const sum = { ...r } as StatInput
    for (const [k] of STAT_FIELDS) sum[k] = r[k] + Number(c[k] ?? 0)
    return sum
  })
}
