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
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    void load()
    void loadPlayers()
  }, [load, loadPlayers])

  if (!me) return null

  return (
    <Shell>
      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="font-display text-5xl">Elenco</h1>

        {(error || actionError) && (
          <p role="alert" className="mt-4 font-medium">
            {error ?? actionError}
          </p>
        )}

        <div className="mt-8 grid gap-12 md:grid-cols-2">
          <RosterView userId={me} title="Meu elenco" editable onError={setActionError} />
          {profiles
            .filter((p) => p.id !== me)
            .map((p) => (
              <RosterView key={p.id} userId={p.id} title={`Elenco de ${p.display_name}`} />
            ))}
        </div>
      </main>
    </Shell>
  )
}
