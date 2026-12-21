import type { Game } from '@/types'

export const HOURS_AFTER = 3 // o mercado reabre 3h depois do início do último jogo do dia
const GAP_HOURS = 8 // intervalo maior que isso entre dois jogos = outro dia de jogos

export type MarketMode = 'auto' | 'open' | 'closed'

export interface MarketState {
  open: boolean
  manual?: boolean // aberto/fechado na mão pelo admin
  closesAt: Date | null // próximo fechamento (com o mercado aberto)
  opensAt: Date | null // reabertura (com o mercado fechado)
}

/** Converte data e hora "de parede" de um fuso em um instante real */
export function zonedTime(date: string, time: string, tz: string): Date {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, m] = time.split(':').map(Number)
  const guess = Date.UTC(y, mo - 1, d, h, m)
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  })
  const offset = (t: number) => {
    const parts = fmt.formatToParts(new Date(t))
    const g = (k: string) => Number(parts.find((p) => p.type === k)?.value)
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - t
  }
  let t = guess - offset(guess)
  t = guess - offset(t)
  return new Date(t)
}

/** Janelas em que o mercado fecha pelo calendário: do 1º jogo do dia até 3h depois do início do último.
 *  Os jogos são agrupados por proximidade (intervalo maior que 8h = outro dia de jogos). */
export function marketWindows(games: Game[], tz: string) {
  const ts = games
    .filter((g) => g.tipoff && /^\d{1,2}:\d{2}$/.test(g.tipoff))
    .map((g) => zonedTime(g.game_date, g.tipoff as string, tz).getTime())
    .sort((a, b) => a - b)
  const groups: number[][] = []
  for (const t of ts) {
    const last = groups[groups.length - 1]
    if (last && t - last[last.length - 1] <= GAP_HOURS * 3600_000) last.push(t)
    else groups.push([t])
  }
  return groups.map((g) => ({
    start: new Date(g[0]),
    end: new Date(g[g.length - 1] + HOURS_AFTER * 3600_000),
    games: g.length,
  }))
}

export function marketState(games: Game[], tz: string, now: Date, mode: MarketMode = 'auto'): MarketState {
  if (mode === 'open') return { open: true, manual: true, closesAt: null, opensAt: null }
  if (mode === 'closed') return { open: false, manual: true, closesAt: null, opensAt: null }
  const windows = marketWindows(games, tz).map((w) => ({ start: w.start.getTime(), end: w.end.getTime() }))
  const t = now.getTime()
  const cur = windows.find((w) => t >= w.start && t < w.end)
  if (cur) return { open: false, closesAt: null, opensAt: new Date(cur.end) }
  const next = windows.find((w) => w.start > t)
  return { open: true, closesAt: next ? new Date(next.start) : null, opensAt: null }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function whenLabel(d: Date, now = new Date()) {
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (d.toDateString() === now.toDateString()) return `hoje às ${time}`
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (d.toDateString() === tomorrow.toDateString()) return `amanhã às ${time}`
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} às ${time}`
}

export function marketText(m: MarketState) {
  if (m.manual) return m.open ? 'Mercado aberto (manual)' : 'Mercado fechado (manual)'
  if (!m.open) return `Mercado fechado · reabre ${whenLabel(m.opensAt!)}`
  return m.closesAt ? `Mercado aberto · fecha ${whenLabel(m.closesAt)}` : 'Mercado aberto'
}
