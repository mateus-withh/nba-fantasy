import { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, HeartPulse, Megaphone, Newspaper, RefreshCw } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '@/store/auth'
import { useInjuries } from '@/store/injuries'
import { useNotices } from '@/store/notices'
import type { NoticeKind } from '@/store/notices'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'

interface Item {
  id: string
  kind: NoticeKind | 'lesao'
  title: string
  body: string | null
  at: string | null
}

const ICON: Record<Item['kind'], LucideIcon> = {
  aviso: Megaphone,
  atualizacao: RefreshCw,
  noticia: Newspaper,
  lesao: HeartPulse,
}
const LABEL: Record<Item['kind'], string> = {
  aviso: 'Aviso',
  atualizacao: 'Atualização',
  noticia: 'Notícia da liga',
  lesao: 'Lesão',
}

const stamp = (iso: string) => {
  const d = new Date(iso)
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

export default function Notifications() {
  const me = useAuth((s) => s.session?.user.id)
  const { notices, seen, updatedBuild, markSeen } = useNotices()
  const injuries = useInjuries((s) => s.byPlayer)
  const players = usePlayers((s) => s.players)
  const slots = useRoster((s) => s.slots)
  const [open, setOpen] = useState(false)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const box = useRef<HTMLDivElement>(null)

  const items = useMemo<Item[]>(() => {
    const list: Item[] = []
    // Lesões só dos jogadores do seu elenco
    for (const s of slots) {
      if (s.user_id !== me) continue
      const inj = injuries.get(s.player_id)
      const p = players.find((x) => x.id === s.player_id)
      if (!inj || !p) continue
      const ret = inj.return_date ? ` · retorno: ${inj.return_date.split('-').reverse().join('/')}` : ''
      list.push({
        id: `inj-${p.id}-${inj.status}-${inj.return_date ?? ''}`,
        kind: 'lesao',
        title: inj.status === 'out' ? `${p.name} está fora` : `${p.name} é dúvida`,
        body: `${inj.detail ?? (inj.status === 'out' ? 'Sem previsão de jogo.' : 'Pode não jogar.')}${ret}`,
        at: null,
      })
    }
    if (updatedBuild) {
      list.push({
        id: `build-${updatedBuild}`,
        kind: 'atualizacao',
        title: 'O app foi atualizado',
        body: 'Você já está usando a versão mais nova.',
        at: new Date(Number(updatedBuild)).toISOString(),
      })
    }
    for (const n of notices) list.push({ id: `n-${n.id}`, kind: n.kind, title: n.title, body: n.body, at: n.created_at })
    return list
  }, [slots, injuries, players, notices, updatedBuild, me])

  const unread = items.filter((i) => !seen.has(i.id)).length

  useEffect(() => {
    if (!open) return
    const click = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', click)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', click)
      window.removeEventListener('keydown', key)
    }
  }, [open])

  const toggle = () => {
    if (!open) {
      // guarda o que era novo para destacar enquanto a lista está aberta
      setFresh(new Set(items.filter((i) => !seen.has(i.id)).map((i) => i.id)))
      markSeen(items.map((i) => i.id))
    }
    setOpen((v) => !v)
  }

  return (
    <div ref={box} className="md:relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread > 0 ? `Notificações, ${unread} novas` : 'Notificações'}
        className="btn-ghost btn-sm relative !px-2.5"
      >
        <Bell size={16} aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-down px-1 text-[10px] font-bold leading-[18px] text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notificações"
          className="card absolute inset-x-3 top-full z-40 mt-2 max-h-[70vh] overflow-y-auto p-2 shadow-xl md:inset-x-auto md:right-0 md:w-[24rem]"
        >
          <h2 className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Notificações</h2>
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted">Nada por aqui ainda. Avisos, atualizações e lesões do seu elenco aparecem neste sininho.</p>
          ) : (
            <ul>
              {items.map((i) => {
                const Icon = ICON[i.kind]
                const isNew = fresh.has(i.id)
                return (
                  <li key={i.id} className={`flex gap-3 rounded-xl px-3 py-3 ${isNew ? 'bg-accent/10' : ''}`}>
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raised">
                      <Icon size={17} aria-hidden className={i.kind === 'lesao' ? 'text-down' : 'text-accent'} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
                        {LABEL[i.kind]}
                        {isNew && <span className="rounded-full bg-accent px-1.5 py-px text-[9px] text-accent-ink">novo</span>}
                        {i.at && <span className="ml-auto font-normal normal-case tracking-normal">{stamp(i.at)}</span>}
                      </span>
                      <b className="block text-sm font-semibold">{i.title}</b>
                      {i.body && <span className="block whitespace-pre-line text-sm text-muted">{i.body}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
