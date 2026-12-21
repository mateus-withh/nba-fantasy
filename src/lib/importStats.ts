import { canonTeam } from '@/lib/teams'
import type { Player } from '@/types'

/** Estatísticas de um jogador em UM jogo */
export interface GameStat {
  player_id: string
  points: number
  rebounds: number
  assists: number
  steals: number
  blocks: number
  turnovers: number
  /** Opcionais (só vão se o CSV trouxer a coluna; célula vazia = sem dado) */
  minutes?: number | null
  starter?: boolean | null
  fgm?: number | null
  fga?: number | null
  fg3m?: number | null
  fg3a?: number | null
  ftm?: number | null
  fta?: number | null
  fouls?: number | null
}

/** Colunas extras aceitas no CSV (todas opcionais) */
export const EXTRA_FIELDS = ['minutes', 'starter', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'fouls'] as const
export type ExtraKey = (typeof EXTRA_FIELDS)[number]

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
  // extras (opcionais)
  min: 'minutes', mp: 'minutes', minutos: 'minutes', minutes: 'minutes',
  titular: 'starter', starter: 'starter', gs: 'starter', start: 'starter',
  fgm: 'fgm', fga: 'fga', fg: 'fg', 'fg%': '',
  '3pm': 'fg3m', fg3m: 'fg3m', '3p': 'fg3m', '3pa': 'fg3a', fg3a: 'fg3a', '3pt': 'fg3', '3': 'fg3',
  ftm: 'ftm', fta: 'fta', ft: 'ft',
  pf: 'fouls', faltas: 'fouls', fouls: 'fouls', falta: 'fouls',
}

/** "5-10", "5/10" ou "5 de 10" -> [convertidas, tentadas] */
function pair(v: string): [number, number] | null {
  const m = v.match(/^(\d+)\s*(?:-|\/|de)\s*(\d+)$/i)
  return m ? [Number(m[1]), Number(m[2])] : null
}

/** "34", "34.5", "34:12" -> minutos (uma casa decimal) */
function parseMinutes(v: string): number | null {
  const t = v.trim().replace(',', '.')
  if (!t) return null
  const clock = t.match(/^(\d{1,2}):(\d{2})$/)
  const n = clock ? Number(clock[1]) + Number(clock[2]) / 60 : Number(t)
  if (!Number.isFinite(n) || n < 0 || n > 80) return NaN
  return Math.round(n * 10) / 10
}

function parseStarter(v: string): boolean | null {
  const t = strip(v)
  if (!t) return null
  if (['1', 's', 'sim', 'y', 'yes', 'true', 'x', 'titular', 'starter'].includes(t)) return true
  if (['0', 'n', 'nao', 'no', 'false', 'reserva', 'bench'].includes(t)) return false
  return undefined as unknown as null
}

function parseCount(v: string): number | null {
  const t = v.trim()
  if (!t || t === '-') return null
  const n = Number(t)
  return Number.isInteger(n) && n >= 0 ? n : NaN
}

export function statsTemplate(players: Player[]): string {
  const lines = players
    .filter((p) => p.active)
    .map((p) => `${p.name};${p.nba_team};0;0;0;0;0;0;0`)
  return ['nome;time;jogos;pts;reb;ast;stl;blk;tov', ...lines].join('\n')
}

/** Modelo completo (com as colunas extras) */
export function statsTemplateFull(players: Player[]): string {
  const lines = players
    .filter((p) => p.active)
    .map((p) => `${p.name};${p.nba_team};0;0;0;0;0;0;0;0;0;0;0;0;0;0;0;0`)
  return ['nome;time;jogos;pts;reb;ast;stl;blk;tov;min;titular;fgm;fga;3pm;3pa;ftm;fta;pf', ...lines].join('\n')
}

export function parseStats(
  text: string,
  players: Player[],
): { rows: GameStat[]; errors: string[]; warnings: string[]; extras: ExtraKey[] } {
  const rows: GameStat[] = []
  const errors: string[] = []
  const warnings: string[] = []
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return { rows, errors: ['Cole o cabeçalho e ao menos uma linha de jogador.'], warnings, extras: [] }

  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ','
  const header = lines[0].split(sep).map((h) => COLS[strip(h)] ?? '')
  const needed = ['name', 'team', ...STAT_FIELDS.map(([k]) => k)]
  if (!needed.every((k) => header.includes(k))) {
    return { rows, errors: ['Cabeçalho inválido. Use: nome;time;jogos;pts;reb;ast;stl;blk;tov'], warnings, extras: [] }
  }

  // Quais colunas extras o arquivo trouxe (fg/3p/ft combinados também valem: "5-10")
  const has = (k: string) => header.includes(k)
  const extras = EXTRA_FIELDS.filter((k) => {
    if (k === 'fgm' || k === 'fga') return has(k) || has('fg')
    if (k === 'fg3m' || k === 'fg3a') return has(k) || has('fg3')
    if (k === 'ftm' || k === 'fta') return has(k) || has('ft')
    return has(k)
  })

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
    if (vals.games > 1) {
      errors.push(`Linha ${n}: ${get('name')} tem ${vals.games} jogos. Suba um dia por vez (jogos = 1).`)
      return
    }
    const row: GameStat = {
      player_id: id,
      points: vals.points,
      rebounds: vals.rebounds,
      assists: vals.assists,
      steals: vals.steals,
      blocks: vals.blocks,
      turnovers: vals.turnovers,
    }

    if (extras.length) {
      const who = get('name')
      const bad = (label: string) => errors.push(`Linha ${n}: valor inválido em ${label} para ${who}.`)
      const ex: Partial<Record<ExtraKey, number | boolean | null>> = {}

      if (extras.includes('minutes')) {
        const m = parseMinutes(get('minutes'))
        if (Number.isNaN(m)) return bad('MIN')
        ex.minutes = m
      }
      if (extras.includes('starter')) {
        const st = parseStarter(get('starter'))
        if (st === undefined) return bad('Titular')
        ex.starter = st
      }
      // Pares: colunas separadas (fgm/fga) ou uma coluna só ("5-10")
      const pairs: [ExtraKey, ExtraKey, string, string, string][] = [
        ['fgm', 'fga', 'fgm', 'fga', 'fg'],
        ['fg3m', 'fg3a', 'fg3m', 'fg3a', 'fg3'],
        ['ftm', 'fta', 'ftm', 'fta', 'ft'],
      ]
      for (const [mk, ak, mcol, acol, joined] of pairs) {
        if (!extras.includes(mk)) continue
        const j = (has(joined) ? pair(get(joined)) : null) ?? (has(mcol) ? pair(get(mcol)) : null)
        if (j) {
          ex[mk] = j[0]
          ex[ak] = j[1]
          continue
        }
        // "FG" / "FT" sozinhos (só um número) valem como convertidas
        const mv = has(mcol) ? parseCount(get(mcol)) : has(joined) ? parseCount(get(joined)) : null
        const av = has(acol) ? parseCount(get(acol)) : null
        if (Number.isNaN(mv) || Number.isNaN(av)) return bad(mk.toUpperCase())
        ex[mk] = mv
        ex[ak] = av
      }
      if (extras.includes('fouls')) {
        const f = parseCount(get('fouls'))
        if (Number.isNaN(f) || (f !== null && f > 12)) return bad('Faltas')
        ex.fouls = f
      }

      // Conferências (erro bloqueia; aviso só avisa)
      const { fgm, fga, fg3m, fg3a, ftm, fta } = ex as Record<string, number | null | undefined>
      const le = (a?: number | null, b?: number | null) => a == null || b == null || a <= b
      if (!le(fgm, fga)) return void errors.push(`Linha ${n}: ${who} tem mais cestas de quadra convertidas do que tentadas.`)
      if (!le(fg3m, fg3a)) return void errors.push(`Linha ${n}: ${who} tem mais bolas de 3 convertidas do que tentadas.`)
      if (!le(ftm, fta)) return void errors.push(`Linha ${n}: ${who} tem mais lances livres convertidos do que tentados.`)
      if (!le(fg3m, fgm)) return void errors.push(`Linha ${n}: ${who} tem mais bolas de 3 do que cestas de quadra.`)
      if (!le(fg3a, fga)) return void errors.push(`Linha ${n}: ${who} tem mais bolas de 3 tentadas do que arremessos de quadra.`)

      // Lance livre que falta saiu da conta dos pontos: pontos = 2 x quadra + bolas de 3 + lances livres
      if (fgm != null && fg3m != null) {
        const expectedFt = vals.points - 2 * fgm - fg3m
        if (ftm == null) {
          if (expectedFt >= 0) ex.ftm = expectedFt
          else warnings.push(`Linha ${n}: ${who}: os pontos (${vals.points}) não fecham com as cestas.`)
        } else if (ftm !== expectedFt) {
          warnings.push(`Linha ${n}: ${who}: ${vals.points} pts, mas as cestas e lances livres dão ${2 * fgm + fg3m + ftm}.`)
        }
      }
      Object.assign(row, ex)
    }

    seen.add(id)
    rows.push(row)
  })

  return { rows, errors, warnings, extras: [...extras] }
}
