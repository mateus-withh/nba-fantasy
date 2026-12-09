import { canonTeam, teamInfo } from '@/lib/teams'
import type { Game, Round } from '@/types'

export interface GameInput {
  game_date: string
  home: string
  away: string
  tipoff: string | null
}

const strip = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

const COLS: Record<string, string> = {
  data: 'date', date: 'date', dia: 'date',
  mandante: 'home', casa: 'home', home: 'home',
  visitante: 'away', fora: 'away', away: 'away',
  horario: 'time', hora: 'time', time: 'time', tipoff: 'time',
}

export const scheduleTemplate = () =>
  ['data;mandante;visitante;horario', '2026-12-10;BOS;NYK;20:00', '10/12/2026;LAL;DEN;22:30'].join('\n')

function parseDate(raw: string): string | null {
  const s = raw.trim()
  let y: number, m: number, d: number
  let hit = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (hit) [y, m, d] = [Number(hit[1]), Number(hit[2]), Number(hit[3])]
  else {
    hit = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
    if (!hit) return null
    ;[d, m, y] = [Number(hit[1]), Number(hit[2]), Number(hit[3])]
  }
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function parseTime(raw: string): string | null | undefined {
  const s = raw.trim()
  if (!s) return null
  const hit = /^(\d{1,2}):(\d{2})$/.exec(s)
  if (!hit || Number(hit[1]) > 23 || Number(hit[2]) > 59) return undefined
  return `${hit[1].padStart(2, '0')}:${hit[2]}`
}

export function parseSchedule(text: string): { rows: GameInput[]; errors: string[] } {
  const rows: GameInput[] = []
  const errors: string[] = []
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { rows, errors: ['Cole o cabeçalho e ao menos um jogo.'] }

  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ','
  const header = lines[0].split(sep).map((h) => COLS[strip(h)] ?? '')
  if (!['date', 'home', 'away'].every((k) => header.includes(k))) {
    return { rows, errors: ['Cabeçalho inválido. Use: data;mandante;visitante;horario'] }
  }

  const seen = new Set<string>()
  lines.slice(1).forEach((line, i) => {
    const n = i + 2
    const cells = line.split(sep).map((c) => c.trim())
    const get = (k: string) => cells[header.indexOf(k)] ?? ''
    const date = parseDate(get('date'))
    const home = canonTeam(get('home'))
    const away = canonTeam(get('away'))
    const time = header.includes('time') ? parseTime(get('time')) : null
    if (!date) return void errors.push(`Linha ${n}: data inválida (${get('date') || 'vazia'}). Use 2026-12-10 ou 10/12/2026.`)
    if (!teamInfo(home)) return void errors.push(`Linha ${n}: time da casa desconhecido (${get('home') || 'vazio'}).`)
    if (!teamInfo(away)) return void errors.push(`Linha ${n}: time visitante desconhecido (${get('away') || 'vazio'}).`)
    if (home === away) return void errors.push(`Linha ${n}: ${home} contra ele mesmo.`)
    if (time === undefined) return void errors.push(`Linha ${n}: horário inválido (${get('time')}). Use 20:00.`)
    const key = `${date}|${home}|${away}`
    if (seen.has(key)) return void errors.push(`Linha ${n}: jogo repetido (${date} ${home} x ${away}).`)
    seen.add(key)
    rows.push({ game_date: date, home, away, tipoff: time })
  })
  return { rows, errors }
}

export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const playsIn = (g: Game, team: string) => g.home === team || g.away === team

/** Rodada em andamento ou a próxima: a mais antiga ainda não fechada */
export const currentRound = (rounds: Round[]) =>
  [...rounds].sort((a, b) => a.number - b.number).find((r) => r.status !== 'closed')

/** Quantos jogos cada time tem na semana da rodada */
export function gamesPerTeam(games: Game[], round: Round | undefined): Map<string, number> {
  const out = new Map<string, number>()
  if (!round) return out
  const to = addDays(round.starts_on, 6)
  for (const g of games) {
    if (g.game_date < round.starts_on || g.game_date > to) continue
    out.set(g.home, (out.get(g.home) ?? 0) + 1)
    out.set(g.away, (out.get(g.away) ?? 0) + 1)
  }
  return out
}
