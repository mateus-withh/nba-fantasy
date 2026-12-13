import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export interface ConfirmRequest {
  title: string
  rows: [label: string, value: string, tone?: 'up' | 'down' | 'strong'][]
  notes: string[]
  confirmLabel: string
}

function Dialog({ req, onAnswer }: { req: ConfirmRequest; onAnswer: (ok: boolean) => void }) {
  const cancel = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancel.current?.focus() // o foco começa em Cancelar, para um Enter sem querer não confirmar
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onAnswer(false)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onAnswer])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onAnswer(false)}
    >
      <div role="alertdialog" aria-modal="true" aria-label={req.title} className="card w-full max-w-md p-6 shadow-2xl">
        <h2 className="font-display text-2xl leading-tight">{req.title}</h2>
        <dl className="mt-4 divide-y divide-line rounded-xl border border-line bg-black/20 text-sm">
          {req.rows.map(([label, value, tone]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
              <dt className="text-muted">{label}</dt>
              <dd
                className={`num text-right ${tone === 'strong' ? 'font-bold' : 'font-medium'} ${tone === 'up' ? 'text-up' : ''} ${tone === 'down' ? 'text-down' : ''}`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <ul className="mt-4 grid gap-1.5 text-xs leading-relaxed text-muted">
          {req.notes.map((n) => (
            <li key={n} className="flex gap-2">
              <span aria-hidden>•</span>
              <span>{n}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end gap-2">
          <button ref={cancel} type="button" className="btn-ghost btn-sm" onClick={() => onAnswer(false)}>
            Cancelar
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onAnswer(true)}>
            {req.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Caixa de confirmação: `const [ask, dialog] = useConfirm()`; `if (!(await ask({...}))) return`; renderize `{dialog}`. */
export function useConfirm() {
  const [pending, setPending] = useState<{ req: ConfirmRequest; resolve: (ok: boolean) => void } | null>(null)
  const ask = (req: ConfirmRequest) => new Promise<boolean>((resolve) => setPending({ req, resolve }))
  // Vai direto para o <body>: assim nenhum card (com cantos cortados) recorta a caixa
  const dialog = pending ? createPortal(
    <Dialog
      req={pending.req}
      onAnswer={(ok) => {
        pending.resolve(ok)
        setPending(null)
      }}
    />,
    document.body,
  ) : null
  return [ask, dialog] as const
}
