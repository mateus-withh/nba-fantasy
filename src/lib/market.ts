import type { Game } from '@/types'

export const HOURS_AFTER = 3 // o mercado reabre 3h depois do início do último jogo do dia

export interface MarketState {
  open: boolean
  closesAt: Date | null // próximo fechamento (com o mercado aberto)
  opensAt: Date | null // reabertura (com o mercado fechado)
}

/** Converte data e hora "de parede" de um fuso em um instante real */
function zonedTime(date: string, time: string, tz: string): Date {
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

export function marketState(games: Game[], tz: string, now: Date): MarketState {
  const byDay = new Map<string, number[]>()
  for (const g of games) {
    if (!g.tipoff || !/^\d{1,2}:\d{2}$/.test(g.tipoff)) continue
    const t = zonedTime(g.game_date, g.tipoff, tz).getTime()
    byDay.set(g.game_date, [...(byDay.get(g.game_date) ?? []), t])
  }
  const windows = [...byDay.values()]
    .map((ts) => ({ start: Math.min(...ts), end: Math.max(...ts) + HOURS_AFTER * 3600_000 }))
    .sort((a, b) => a.start - b.start)

  const t = now.getTime()
  const cur = windows.find((w) => t >= w.start && t < w.end)
  if (cur) {
    let end = cur.end
    for (const w of windows) if (w.start <= end && w.end > end) end = w.end
    return { open: false, closesAt: null, opensAt: new Date(end) }
  }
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
  if (!m.open) return `Mercado fechado · reabre ${whenLabel(m.opensAt!)}`
  return m.closesAt ? `Mercado aberto · fecha ${whenLabel(m.closesAt)}` : 'Mercado aberto'
}
