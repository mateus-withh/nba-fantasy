/** Estatísticas extras de um jogo (tudo opcional: jogos antigos não têm) */
export interface GameExtras {
  game_date: string
  points: number
  fantasy: number
  minutes: number | null
  starter: boolean | null
  fgm: number | null
  fga: number | null
  fg3m: number | null
  fg3a: number | null
  ftm: number | null
  fta: number | null
  fouls: number | null
}

export const EXTRA_COLS = 'minutes,starter,fgm,fga,fg3m,fg3a,ftm,fta,fouls'

const num = (v: unknown): number | null => (v == null || v === '' ? null : Number(v))

/** Linha crua do banco -> GameExtras (colunas que não existem viram null) */
export function toExtras(r: Record<string, unknown>): GameExtras {
  return {
    game_date: String(r.game_date),
    points: Number(r.points ?? 0),
    fantasy: Number(r.fantasy ?? 0),
    minutes: num(r.minutes),
    starter: r.starter == null ? null : Boolean(r.starter),
    fgm: num(r.fgm), fga: num(r.fga),
    fg3m: num(r.fg3m), fg3a: num(r.fg3a),
    ftm: num(r.ftm), fta: num(r.fta),
    fouls: num(r.fouls),
  }
}

export type Pair = { m: number; a: number }

export interface ShotSummary {
  games: number
  /** jogos com algum dado novo (minutos ou arremessos) */
  withData: number
  mpg: number | null
  starts: number
  startsOf: number
  fg: Pair | null
  fg3: Pair | null
  ft: Pair | null
  fpg: number | null
  /** fantasy por minuto jogado */
  fpm: number | null
  floor: number | null
  ceil: number | null
}

/** Soma só os jogos em que o par (convertidas, tentadas) existe */
function pairOf(logs: GameExtras[], m: keyof GameExtras, a: keyof GameExtras): Pair | null {
  let sm = 0
  let sa = 0
  let any = false
  for (const l of logs) {
    const x = l[m] as number | null
    const y = l[a] as number | null
    if (x == null || y == null) continue
    sm += x
    sa += y
    any = true
  }
  return any ? { m: sm, a: sa } : null
}

/** `logs` do mais novo para o mais velho */
export function summarize(logs: GameExtras[]): ShotSummary {
  const withMin = logs.filter((l) => l.minutes != null)
  const minTotal = withMin.reduce((s, l) => s + (l.minutes ?? 0), 0)
  const fantMin = withMin.reduce((s, l) => s + l.fantasy, 0)
  const starterKnown = logs.filter((l) => l.starter != null)
  const withFouls = logs.filter((l) => l.fouls != null)
  const fant = logs.map((l) => l.fantasy)
  return {
    games: logs.length,
    withData: logs.filter((l) => l.minutes != null || l.fga != null || l.fg3a != null || l.fta != null).length,
    mpg: withMin.length ? minTotal / withMin.length : null,
    starts: starterKnown.filter((l) => l.starter).length,
    startsOf: starterKnown.length,
    fg: pairOf(logs, 'fgm', 'fga'),
    fg3: pairOf(logs, 'fg3m', 'fg3a'),
    ft: pairOf(logs, 'ftm', 'fta'),
    fpg: withFouls.length ? withFouls.reduce((s, l) => s + (l.fouls ?? 0), 0) / withFouls.length : null,
    fpm: minTotal > 0 ? fantMin / minTotal : null,
    floor: fant.length ? Math.min(...fant) : null,
    ceil: fant.length ? Math.max(...fant) : null,
  }
}

/** Percentual a partir da soma dos arremessos (não da média dos percentuais) */
export const pct = (p: Pair | null): number | null => (p && p.a > 0 ? (p.m / p.a) * 100 : null)
