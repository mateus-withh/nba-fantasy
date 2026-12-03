import { useState } from 'react'
import { logoSources } from '@/lib/teams'

// Mostra a logo do time; se nenhuma fonte carregar (ou a sigla não for reconhecida), mostra a sigla
export default function TeamLogo({ abbr, size = 96 }: { abbr: string; size?: number }) {
  const [i, setI] = useState(0)
  const srcs = logoSources(abbr)

  if (i >= srcs.length) {
    return (
      <span
        aria-hidden
        className="font-display grid shrink-0 place-items-center bg-raised"
        style={{ width: size, height: size, fontSize: size / 2.4 }}
      >
        {abbr.toUpperCase()}
      </span>
    )
  }

  return (
    <span className="grid shrink-0 place-items-center bg-fg p-3" style={{ width: size, height: size }}>
      <img
        src={srcs[i]}
        alt=""
        referrerPolicy="no-referrer"
        className="max-h-full max-w-full object-contain"
        onError={() => setI(i + 1)}
      />
    </span>
  )
}
