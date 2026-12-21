import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import TeamLogo from '@/components/TeamLogo'
import { zonedTime } from '@/lib/market'
import { addDays, todayISO } from '@/lib/schedule'
import { teamColor } from '@/lib/teamColors'
import { useGames } from '@/store/games'
import type { Game } from '@/types'

const BRT = 'America/Sao_Paulo'
const DAYS_SHORT = 3
const DAYS_LONG = 7
const LIVE_WINDOW_MS = 3 * 60 * 60 * 1000

const weekday = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })

/** Jogos de hoje e dos próximos dias, com o horário de Brasília. */
export default function UpcomingGames() {
  const { games, tz, load } = useGames()
  useEffect(() => {
    void load()
  }, [load])

  const [more, setMore] = useState(false)
  const daysAhead = more ? DAYS_LONG : DAYS_SHORT
  const now = Date.now()
  const today = todayISO()
  const last = addDays(today, daysAhead - 1)

  const rows = games
    .map((g) => {
      const hm = g.tipoff ? /^(\d{1,2}:\d{2})/.exec(g.tipoff)?.[1] : null
      const at = hm ? zonedTime(g.game_date, hm, tz) : null
      return { g, at }
    })
    // Passou há mais de 3h = já acabou. Sem horário: vale o dia.
    .filter(({ g, at }) => (at ? at.getTime() >= now - LIVE_WINDOW_MS : g.game_date >= today) && g.game_date <= last)
    .sort((a, b) => a.g.game_date.localeCompare(b.g.game_date) || (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0))

  const days = [...new Set(rows.map((r) => r.g.game_date))]

  return (
    <section aria-label="Jogos de hoje e dos próximos dias" className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl">Jogos de hoje e dos próximos dias</h2>
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Horário de Brasília</span>
      </div>

      {days.length === 0 ? (
        <p className="card mt-3 p-5 text-sm text-muted">
          {games.length === 0 ? 'O calendário ainda não foi cadastrado.' : `Nenhum jogo nos próximos ${daysAhead} dias.`}
        </p>
      ) : (
        days.map((d) => (
          <div key={d} className="mt-5">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.12em]">
              <span className="capitalize">{weekday(d)}</span>
              {d === today && <span className="rounded-full bg-fg px-2 py-0.5 text-[10px] text-bg">HOJE</span>}
              {d === addDays(today, 1) && <span className="rounded-full bg-raised px-2 py-0.5 text-[10px]">AMANHÃ</span>}
            </h3>
            <ul className="mt-2 grid gap-3 sm:grid-cols-2">
              {rows
                .filter((r) => r.g.game_date === d)
                .map(({ g, at }) => (
                  <GameCard key={g.id} g={g} at={at} done={!!at && at.getTime() + LIVE_WINDOW_MS < now} />
                ))}
            </ul>
          </div>
        ))
      )}
      {games.length > 0 && (
        <button type="button" className="chip mt-4" onClick={() => setMore(!more)}>
          {more ? 'Mostrar menos dias' : `Ver os próximos ${DAYS_LONG} dias`}
        </button>
      )}
    </section>
  )
}

function GameCard({ g, at, done }: { g: Game; at: Date | null; done: boolean }) {
  const time = at ? at.toLocaleTimeString('pt-BR', { timeZone: BRT, hour: '2-digit', minute: '2-digit' }) : null
  // Jogo noturno dos EUA pode cair no dia seguinte em Brasília
  const brtDate = at ? at.toLocaleDateString('en-CA', { timeZone: BRT }) : null
  const nextDay = brtDate && brtDate !== g.game_date ? brtDate.slice(8, 10) + '/' + brtDate.slice(5, 7) : null
  const live = !!at && !done && at.getTime() <= Date.now()

  return (
    <li
      className={`dark-scope relative overflow-hidden rounded-2xl border border-line ${done ? 'opacity-60' : ''}`}
      style={{
        background: `linear-gradient(90deg, ${teamColor(g.home)} 0%, rgb(8 14 70 / 0.92) 30%, rgb(8 14 70 / 0.92) 70%, ${teamColor(g.away)} 100%)`,
      }}
    >
      <Link to={`/jogos/${g.id}`} aria-label={`Abrir o jogo ${g.home} contra ${g.away}`} className="block hover:bg-white/5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-5">
        <span className="flex items-center gap-2">
          <TeamLogo abbr={g.home} size={64} />
          <b className="font-display text-3xl leading-none">{g.home}</b>
        </span>
        <span className="text-center">
          <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-accent">vs</span>
        </span>
        <span className="flex items-center justify-end gap-2">
          <b className="font-display text-3xl leading-none">{g.away}</b>
          <TeamLogo abbr={g.away} size={64} />
        </span>
      </div>
      <p className="border-t border-white/10 bg-black/25 px-4 py-1.5 text-center text-sm font-semibold">
        {live ? <span className="text-up">Em andamento · </span> : done ? <span className="text-muted">Encerrado · </span> : null}
        {time ?? 'Horário a definir'}
        {nextDay && <span className="ml-1 text-xs font-normal text-muted">(dia {nextDay})</span>}
      </p>
      </Link>
    </li>
  )
}
