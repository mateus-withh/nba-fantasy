import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, DatabaseBackup, Megaphone, ShieldCheck, Store, Trophy, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import Shell from '@/components/Shell'
import NewRound from '@/components/admin/NewRound'
import RoundTools from '@/components/admin/RoundTools'
import PlayersAdmin from '@/components/admin/PlayersAdmin'
import MarketControl from '@/components/MarketControl'
import EconomyControl from '@/components/EconomyControl'
import ValuationSettings from '@/components/ValuationSettings'
import ScoringSettings from '@/components/ScoringSettings'
import ScheduleImport from '@/components/ScheduleImport'
import BackupPanel from '@/components/BackupPanel'
import NoticesAdmin from '@/components/admin/NoticesAdmin'
import { useAuth } from '@/store/auth'

const TABS: { id: string; label: string; hint: string; Icon: LucideIcon }[] = [
  { id: 'rodadas', label: 'Rodadas e jogos', hint: 'Criar e fechar rodadas, importar os jogos de cada dia', Icon: Trophy },
  { id: 'mercado', label: 'Mercado e economia', hint: 'Abrir ou fechar o mercado, rendimento, taxas, valorização e pontuação', Icon: Store },
  { id: 'calendario', label: 'Calendário', hint: 'Importar os jogos da NBA (datas e horários)', Icon: CalendarDays },
  { id: 'jogadores', label: 'Jogadores', hint: 'Cadastrar, editar, ativar, transferir, importar e fotos', Icon: Users },
  { id: 'avisos', label: 'Avisos', hint: 'Escrever avisos que aparecem no sininho de todos', Icon: Megaphone },
  { id: 'backup', label: 'Backup', hint: 'Baixar e restaurar tudo', Icon: DatabaseBackup },
]

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="font-display text-2xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export default function Admin() {
  const { profile, loading } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === params.get('aba'))?.id ?? 'rodadas'
  const active = TABS.find((t) => t.id === tab)!

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [tab])

  if (loading || !profile) return <Shell><p className="p-8">Carregando…</p></Shell>
  if (profile.role !== 'admin') return <Navigate to="/" replace />

  return (
    <Shell>
      <main className="mx-auto max-w-5xl px-5 py-8">
        <div className="admin-banner">
          <ShieldCheck size={26} aria-hidden />
          <div>
            <h1 className="font-display text-3xl">Painel do administrador</h1>
            <p className="text-sm opacity-80">Tudo o que só você faz fica aqui. Os outros jogadores não veem esta página.</p>
          </div>
        </div>

        <nav aria-label="Seções do admin" className="mt-5 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setParams({ aba: id })}
              aria-pressed={tab === id}
              className="admin-tab"
            >
              <Icon size={18} aria-hidden />
              {label}
            </button>
          ))}
        </nav>
        <p className="mt-3 text-sm text-muted">{active.hint}</p>

        <div className="mt-5 space-y-6">
          {tab === 'rodadas' && (
            <>
              <Block title="Nova rodada">
                <NewRound />
              </Block>
              <Block title="Jogos e fechamento">
                <RoundTools />
              </Block>
            </>
          )}
          {tab === 'mercado' && (
            <>
              <MarketControl />
              <EconomyControl />
              <ValuationSettings />
              <ScoringSettings edit />
            </>
          )}
          {tab === 'calendario' && <ScheduleImport />}
          {tab === 'jogadores' && (
            <Block title="Jogadores">
              <PlayersAdmin />
            </Block>
          )}
          {tab === 'avisos' && <NoticesAdmin />}
          {tab === 'backup' && <BackupPanel />}
        </div>
      </main>
    </Shell>
  )
}
