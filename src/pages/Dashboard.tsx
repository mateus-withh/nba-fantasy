import { LogOut } from 'lucide-react'
import { useAuth } from '@/store/auth'

const FASES = [
  'Fundação e login',
  'Jogadores',
  'Elenco e mercado',
  'Lances',
  'Rodadas e pontuação',
  'Valorização automática',
  'Ranking, histórico e backup',
]

export default function Dashboard() {
  const { profile, session, signOut } = useAuth()
  const nome = profile?.display_name ?? session?.user.email ?? ''

  return (
    <div className="min-h-screen bg-maple text-ink">
      <header className="flex items-center justify-between border-b-2 border-key px-6 py-4">
        <span className="font-display text-2xl text-key">Fantasy NBA</span>
        <div className="flex items-center gap-4 text-sm">
          <span>
            {nome}
            {profile?.role === 'admin' && (
              <span className="ml-2 bg-key px-1.5 py-0.5 text-xs text-white">admin</span>
            )}
          </span>
          <button
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"
          >
            <LogOut size={16} aria-hidden /> Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="font-display text-5xl">Olá, {nome}</h1>

        {profile ? (
          <p className="mt-3 max-w-prose">
            Login e perfil funcionando. O próximo passo é cadastrar os jogadores.
          </p>
        ) : (
          <p role="alert" className="mt-3 max-w-prose">
            Sua conta ainda não tem perfil. Rode o arquivo supabase/schema.sql no SQL Editor e entre de novo.
          </p>
        )}

        <ol className="mt-10 border-l-2 border-key">
          {FASES.map((fase, i) => (
            <li key={fase} className="relative py-3 pl-6">
              <span
                aria-hidden
                className={`absolute -left-[7px] top-[1.15rem] size-3 rounded-full border-2 border-key ${
                  i === 0 ? 'bg-key' : 'bg-maple'
                }`}
              />
              <span className="font-medium">
                Fase {i + 1}: {fase}
              </span>
              <span className="ml-2 text-sm opacity-70">
                {i === 0 ? 'Concluída' : i === 1 ? 'Próxima' : ''}
              </span>
            </li>
          ))}
        </ol>
      </main>
    </div>
  )
}
