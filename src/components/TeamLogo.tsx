import { useState } from 'react'
import { logoSources } from '@/lib/teams'

// Logo do time na versão para fundo escuro (SVG transparente, sem tarja branca).
// Se nenhuma fonte carregar (ou a sigla não for reconhecida), mostra a sigla.
export default function TeamLogo({ abbr, size = 96 }: { abbr: string; size?: number }) {
  const [i, setI] = useState(0)
  const srcs = logoSources(abbr)

  if (i >= srcs.length) {
    return (
      <span
        aria-hidden
        className="font-display grid shrink-0 place-items-center rounded-full bg-raised"
        style={{ width: size, height: size, fontSize: size / 2.6 }}
      >
        {abbr.toUpperCase()}
      </span>
    )
  }

  return (
    <img
      src={srcs[i]}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
      onError={() => setI(i + 1)}
    />
  )
}
