import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Photo } from '@/components/RosterDeck'
import { splitName } from '@/lib/names'
import { teamColor } from '@/lib/teamColors'
import type { Player } from '@/types'

export interface Highlight {
  key: string
  label: string
  icon: LucideIcon
  player: Player
  value: string
  unit: string
  sub: string
  owner: string // 'Livre' | 'Você' | nome do amigo
}

/** Carrossel de cartas: uma por destaque da rodada. Passa sozinho; para ao passar o mouse. */
export default function Highlights({ items }: { items: Highlight[] }) {
  const box = useRef<HTMLDivElement>(null)
  const paused = useRef(false)

  const step = (dir: 1 | -1) => {
    const el = box.current
    if (!el) return
    const card = el.querySelector<HTMLElement>('.hl-card')
    const by = (card?.offsetWidth ?? 220) + 16
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
    if (dir === 1 && end) el.scrollTo({ left: 0, behavior: 'smooth' })
    else if (dir === -1 && el.scrollLeft <= 4) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
    else el.scrollBy({ left: dir * by, behavior: 'smooth' })
  }

  useEffect(() => {
    if (items.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => {
      if (!paused.current) step(1)
    }, 4200)
    return () => clearInterval(id)
  }, [items.length])

  if (items.length === 0) return null

  return (
    <section aria-label="Destaques da rodada" className="mt-2">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Destaques da rodada</h2>
          <p className="mt-1 text-xs text-muted md:hidden">Quem mais se destacou até agora. Jogador livre dá para comprar.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost btn-sm" aria-label="Destaque anterior" onClick={() => step(-1)}>
            <ChevronLeft size={16} aria-hidden />
          </button>
          <button className="btn-ghost btn-sm" aria-label="Próximo destaque" onClick={() => step(1)}>
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </div>
      <div
        ref={box}
        className="hl-track mt-4 md:mt-1"
        onMouseEnter={() => (paused.current = true)}
        onMouseLeave={() => (paused.current = false)}
        onFocus={() => (paused.current = true)}
        onBlur={() => (paused.current = false)}
        onTouchStart={() => (paused.current = true)}
      >
        {items.map((h) => {
          const [first, last] = splitName(h.player.name)
          const Icon = h.icon
          return (
            <Link
              key={h.key}
              to={`/jogadores/${h.player.id}`}
              className="deck-card hl-card"
              style={{ '--tc': teamColor(h.player.nba_team) } as React.CSSProperties}
            >
              <span className="deck-bg" />
              <span className="deck-photo">
                <Photo player={h.player} />
              </span>
              <span className="deck-slot hl-label">
                <Icon size={13} aria-hidden /> {h.label}
              </span>
              <span className="deck-info hl-info">
                <span className="hl-value">
                  {h.value}
                  <small>{h.unit}</small>
                </span>
                <span className="deck-first">{first}</span>
                <span className="deck-last">{last}</span>
                <span className="hl-sub">{h.sub}</span>
                <span className={`hl-owner ${h.owner === 'Livre' ? 'free' : h.owner === 'Você' ? 'mine' : ''}`}>{h.owner}</span>
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
