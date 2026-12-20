import type { Injury } from '@/store/injuries'

export const injuryLabel = (i: Injury) => (i.status === 'out' ? 'OUT' : 'DÚVIDA')

export const injuryText = (i: Injury) =>
  [i.status === 'out' ? 'Fora' : 'Dúvida', i.detail, i.return_date ? `retorno: ${i.return_date}` : null].filter(Boolean).join(' · ')

/** Selo de lesão (OUT / DÚVIDA); não renderiza nada sem lesão. */
export default function InjuryBadge({ injury, className = '' }: { injury?: Injury; className?: string }) {
  if (!injury) return null
  return (
    <span className={`inj-badge is-${injury.status} ${className}`} title={injuryText(injury)}>
      {injuryLabel(injury)}
    </span>
  )
}
