import { useEffect, useState } from 'react'
import Shell from '@/components/Shell'
import RosterView from '@/components/RosterView'
import { useAuth } from '@/store/auth'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'

export default function Roster() {
  const me = useAuth((s) => s.session?.user.id)
  const { profiles, load, error } = useRoster()
  const loadPlayers = usePlayers((s) => s.load)
  const [viewing, setViewing] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    void load()
    void loadPlayers()
  }, [load, loadPlayers])

  if (!me) return null

  const target = viewing ?? me
  const tabs = [
    { id: me, label: 'Meu elenco' },
    ...profiles.filter((p) => p.id !== me).map((p) => ({ id: p.id, label: p.display_name })),
  ]

  return (
    <Shell>
      <main className="fit mx-auto max-w-7xl px-5 py-8">
        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2">
        <h1 className="font-display text-4xl">Elenco</h1>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button key={t.id} className="chip" aria-pressed={target === t.id} onClick={() => setViewing(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        </div>

        {(error || actionError) && (
          <p role="alert" className="mt-4 text-sm font-medium">
            {error ?? actionError}
          </p>
        )}

        <div className="mt-4 md:min-h-0 md:flex-1">
          <RosterView key={target} userId={target} editable={target === me} onError={setActionError} />
        </div>
      </main>
    </Shell>
  )
}
