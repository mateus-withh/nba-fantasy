import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Newspaper, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useNotices } from '@/store/notices'
import type { NoticeKind } from '@/store/notices'

const KINDS: { id: NoticeKind; label: string }[] = [
  { id: 'aviso', label: 'Aviso' },
  { id: 'atualizacao', label: 'Atualização do app' },
  { id: 'noticia', label: 'Notícia da liga' },
]

export default function NoticesAdmin() {
  const { notices, load, add, remove } = useNotices()
  const [kind, setKind] = useState<NoticeKind>('aviso')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [newsMsg, setNewsMsg] = useState<string | null>(null)
  const [fetching, setFetching] = useState(false)

  useEffect(() => {
    void load()
  }, [load])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    const err = await add({ kind, title, body })
    setBusy(false)
    if (err) {
      setMsg(`Não deu certo: ${err}. Se a tabela de avisos não existe, rode o supabase/fase23.sql.`)
      return
    }
    setTitle('')
    setBody('')
    setMsg('Aviso enviado. Todos veem no sininho.')
  }

  const fetchNews = async () => {
    setFetching(true)
    setNewsMsg(null)
    const { data, error } = await supabase.functions.invoke('sync-news', { body: {} })
    setFetching(false)
    if (error || !(data as { ok?: boolean } | null)?.ok) {
      let why = ''
      const ctx = (error as { context?: Response } | null)?.context
      if (ctx && typeof ctx.json === 'function') {
        try {
          const body = await ctx.json()
          why = body?.error ?? body?.message ?? ''
        } catch {
          why = ''
        }
        if (!why) why = `código ${ctx.status}${ctx.status === 404 ? ' (função não encontrada: publique a sync-news)' : ''}`
      } else if (error) why = error.message
      else if ((data as { error?: string } | null)?.error) why = String((data as { error: string }).error)
      setNewsMsg(`Não deu certo. Motivo: ${why || 'desconhecido'}`)
      return
    }
    await load()
    const rep = (data as { report?: Record<string, string> }).report
    setNewsMsg(`Manchetes atualizadas. ${rep ? Object.entries(rep).map(([k, v]) => `${k}: ${v}`).join(' · ') : ''}`)
  }

  return (
    <section className="card p-5">
      <h2 className="font-display text-2xl">Avisos no sininho</h2>
      <form onSubmit={(e) => void send(e)} className="mt-4 grid gap-3">
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Tipo</span>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as NoticeKind)}>
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Título</span>
          <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Texto (opcional)</span>
          <textarea className="input" rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={busy || !title.trim()}>
            Enviar aviso
          </button>
          {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-line p-4">
        <Newspaper size={18} aria-hidden className="text-accent" />
        <span className="min-w-0 flex-1 text-sm">
          <b>Notícias da liga</b>
          <span className="block text-muted">Manchetes da ESPN, CBS Sports e Yahoo Sports entram sozinhas no sininho (com o link). Aqui você busca na hora.</span>
        </span>
        <button type="button" className="btn-ghost btn-sm" disabled={fetching} onClick={() => void fetchNews()}>
          {fetching ? 'Buscando…' : 'Buscar agora'}
        </button>
        {newsMsg && <span role="status" className="w-full text-sm text-muted">{newsMsg}</span>}
      </div>

      <h3 className="mt-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Já enviados</h3>
      {notices.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Nenhum aviso ainda.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {notices.map((n) => (
            <li key={n.id} className="flex items-start gap-3 py-3">
              <span className="min-w-0 flex-1 text-sm">
                <b className="block">{n.title}</b>
                <span className="text-xs text-muted">
                  {KINDS.find((k) => k.id === n.kind)?.label} · {new Date(n.created_at).toLocaleDateString('pt-BR')}
                </span>
                {n.body && <span className="mt-1 block whitespace-pre-line text-muted">{n.body}</span>}
              </span>
              <button
                type="button"
                aria-label={`Apagar o aviso ${n.title}`}
                className="link !no-underline"
                onClick={() => {
                  if (window.confirm('Apagar este aviso para todos?')) void remove(n.id)
                }}
              >
                <Trash2 size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
