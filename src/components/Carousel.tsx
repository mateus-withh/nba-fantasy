import { useEffect, useRef, useState } from 'react'

export interface CarouselItem {
  key: string
  first: string
  last: string
  team?: string
  label: string
  srcs: string[]
  initials: string
  empty?: boolean
}

interface Props {
  items: CarouselItem[]
  active: number
  onChange: (index: number) => void
}

const X = [0, 215, 360, 470, 560]
const SCALE = [1, 0.74, 0.62, 0.52, 0.45]

function Figure({ srcs, initials }: { srcs: string[]; initials: string }) {
  const [i, setI] = useState(0)
  return (
    <div className="cv-figure">
      {i >= srcs.length ? (
        <div className="cv-initials">{initials}</div>
      ) : (
        <img src={srcs[i]} alt="" referrerPolicy="no-referrer" draggable={false} onError={() => setI(i + 1)} />
      )}
    </div>
  )
}

export default function Carousel({ items, active, onChange }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef({ on: false, moved: false, x: 0 })
  const [width, setWidth] = useState(880)
  const n = items.length

  useEffect(() => {
    const el = stage.current
    if (!el) return
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const go = (d: number) => onChange((active + d + n) % n)
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d.on) return
      const dx = e.clientX - d.x
      if (Math.abs(dx) > 60) {
        d.moved = true
        go(dx < 0 ? 1 : -1)
        d.x = e.clientX
      }
    }
    const up = () => {
      drag.current.on = false
      stage.current?.classList.remove('dragging')
      setTimeout(() => {
        drag.current.moved = false
      }, 0)
    }
    document.addEventListener('keydown', key)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      document.removeEventListener('keydown', key)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [active, n, onChange])

  if (n === 0) return null

  // Em telas estreitas os vizinhos se aproximam do cartão central (efeito de pilha)
  const s = Math.min(1, width / 880)
  const cur = items[active]

  return (
    <div
      ref={stage}
      className="cv-stage mx-auto max-w-[880px]"
      aria-roledescription="carrossel"
      onPointerDown={(e) => {
        drag.current = { on: true, moved: false, x: e.clientX }
        stage.current?.classList.add('dragging')
      }}
    >
      <div className="cv-poslabel hidden sm:block">{cur.label}</div>

      {items.map((it, i) => {
        let rel = (((i - active) % n) + n) % n
        if (rel > n / 2) rel -= n
        const a = Math.min(Math.abs(rel), 4)
        const sign = rel < 0 ? -1 : 1
        return (
          <article
            key={it.key}
            className={`cv-card${rel === 0 ? ' is-active' : ''}${it.empty ? ' is-empty' : ''}`}
            aria-current={rel === 0}
            onClick={() => {
              if (!drag.current.moved) onChange(i)
            }}
            style={{
              zIndex: 10 - a,
              transform: `translateX(${sign * X[a] * s}px) translateY(${rel === 0 ? 0 : 18}px) scale(${SCALE[a]})`,
            }}
          >
            <div className="cv-bg" />
            {it.empty ? <div className="cv-initials">{it.initials}</div> : <Figure srcs={it.srcs} initials={it.initials} />}
            {it.team && <div className="cv-badge">{it.team}</div>}
            <div className="cv-side">{`${it.first} ${it.last}`.trim()}</div>
          </article>
        )
      })}

      <div key={cur.key} className={`cv-caption${cur.last.length > 13 ? ' long' : ''}`}>
        <span className="first">{cur.first}</span>
        <span className="last">{cur.last}</span>
      </div>
    </div>
  )
}
