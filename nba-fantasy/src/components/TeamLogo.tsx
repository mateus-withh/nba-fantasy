import { useState } from 'react'
import { logoUrl } from '@/lib/teams'

// Mostra a logo do time; se não carregar (ou a sigla não for reconhecida), mostra a sigla
export default function TeamLogo({ abbr, size = 96 }: { abbr: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const url = logoUrl(abbr)

  if (!url || failed) {
    return (
      <span
        aria-hidden
        className="num grid shrink-0 place-items-center rounded-2xl bg-raised font-bold"
        style={{ width: size, height: size, fontSize: size / 3.2 }}
      >
        {abbr.toUpperCase()}
      </span>
    )
  }

  return (
    <span className="grid shrink-0 place-items-center rounded-2xl bg-white/95 p-3" style={{ width: size, height: size }}>
      <img src={url} alt="" className="max-h-full max-w-full object-contain" onError={() => setFailed(true)} />
    </span>
  )
}
