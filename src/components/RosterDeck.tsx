import InjuryBadge from '@/components/InjuryBadge'
import { useInjuries } from '@/store/injuries'
import { useState } from 'react'
import { SLOTS, SLOT_LABEL, canPlay, positionsOf } from '@/lib/slots'
import { headshotSources } from '@/lib/photos'
import { initialsOf, splitName } from '@/lib/names'
import { teamColor } from '@/lib/teamColors'
import type { Player, SlotKey } from '@/types'

interface Props {
  byslot: Map<SlotKey, Player | undefined>
  avgs: Map<SlotKey, number | null>
  active: number
  onChange: (index: number) => void
  /** Se true, as cartas podem ser arrastadas (só o dono do elenco, com mercado aberto) */
  draggable: boolean
  onMove: (from: SlotKey, to: SlotKey) => void
}

export function Photo({ player }: { player: Player }) {
  const srcs = player.nba_id ? headshotSources(player.nba_id, true) : []
  const [i, setI] = useState(0)
  if (i >= srcs.length) return <div className="deck-initials">{initialsOf(player.name)}</div>
  return (
    <img
      src={srcs[i]}
      alt=""
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setI(i + 1)}
    />
  )
}

/** Dá para soltar `from` em `to`? (vaga vazia, ou troca em que os dois jogam na vaga do outro) */
export function canSwap(byslot: Map<SlotKey, Player | undefined>, from: SlotKey, to: SlotKey) {
  const a = byslot.get(from)
  if (!a || from === to || !canPlay(a, to)) return false
  const b = byslot.get(to)
  return !b || canPlay(b, from)
}

export default function RosterDeck({ byslot, avgs, active, onChange, draggable, onMove }: Props) {
  const [dragging, setDragging] = useState<SlotKey | null>(null)
  const [over, setOver] = useState<SlotKey | null>(null)
  const injuries = useInjuries((s) => s.byPlayer)

  return (
    <div className="deck-grid" role="list">
      {SLOTS.map((slot, i) => {
        const player = byslot.get(slot)
        const isActive = i === active
        const dropOk = dragging ? canSwap(byslot, dragging, slot) : false
        const cls = [
          'deck-card',
          !player && 'is-empty',
          isActive && 'is-active',
          dragging === slot && 'is-dragging',
          dragging && dragging !== slot && (dropOk ? 'drop-ok' : 'drop-no'),
          over === slot && dropOk && 'drop-over',
        ]
          .filter(Boolean)
          .join(' ')
        const avg = avgs.get(slot)
        const [first, last] = player ? splitName(player.name) : ['', '']
        return (
          <button
            key={slot}
            type="button"
            role="listitem"
            className={cls}
            style={player ? ({ '--tc': teamColor(player.nba_team) } as React.CSSProperties) : undefined}
            aria-label={player ? `${SLOT_LABEL[slot]}: ${player.name}` : `${SLOT_LABEL[slot]}: vaga livre`}
            aria-pressed={isActive}
            draggable={draggable && !!player}
            onClick={() => onChange(i)}
            onDragStart={(e) => {
              setDragging(slot)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', slot)
            }}
            onDragEnd={() => {
              setDragging(null)
              setOver(null)
            }}
            onDragOver={(e) => {
              if (!dragging || !dropOk) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (over !== slot) setOver(slot)
            }}
            onDragLeave={() => over === slot && setOver(null)}
            onDrop={(e) => {
              e.preventDefault()
              const from = dragging
              setDragging(null)
              setOver(null)
              if (from && canSwap(byslot, from, slot)) onMove(from, slot)
            }}
          >
            {player ? (
              <>
                <span className="deck-bg" />
                <span className="deck-photo">
                  <Photo player={player} />
                </span>
                <span className="deck-slot">{slot === 'SIXTH' ? '6º' : slot}</span>
                <InjuryBadge injury={injuries.get(player.id)} className="deck-inj" />
                <span className="deck-avg">
                  <b>{avg == null ? '–' : Math.round(avg)}</b>
                  <i>MÉDIA</i>
                </span>
                <span className="deck-info">
                  <span className="deck-first">{first}</span>
                  <span className="deck-last">{last}</span>
                  <span className="deck-pos">
                    {positionsOf(player).map((p) => (
                      <i key={p} className={slot === 'SIXTH' ? (p === player.position ? 'play' : '') : p === slot ? 'play' : ''}>
                        {p}
                      </i>
                    ))}
                  </span>
                </span>
              </>
            ) : (
              <span className="deck-empty">
                <b>{slot === 'SIXTH' ? '6º' : slot}</b>
                <span>Vaga livre</span>
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
