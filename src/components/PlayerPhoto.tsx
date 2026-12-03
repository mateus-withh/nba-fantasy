import { useState } from 'react'
import { headshotSources } from '@/lib/photos'

// Foto do rosto do jogador; sem ID (ou se nenhuma fonte carregar), mostra as iniciais
export default function PlayerPhoto({ name, nbaId, size = 48 }: { name: string; nbaId: number | null; size?: number }) {
  const [i, setI] = useState(0)
  const box = { width: size, height: size }
  const srcs = nbaId ? headshotSources(nbaId) : []
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  if (i >= srcs.length) {
    return (
      <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-raised text-sm font-bold text-muted" style={box}>
        {initials}
      </span>
    )
  }

  return (
    <span className="block shrink-0 overflow-hidden rounded-full bg-raised" style={box}>
      <img
        src={srcs[i]}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-top"
        onError={() => setI(i + 1)}
      />
    </span>
  )
}
