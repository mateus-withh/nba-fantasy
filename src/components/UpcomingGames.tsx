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
    <li className={`card relative overflow-hidden ${done ? 'opacity-60' : ''}`}>
      <span aria-hidden className="absolute inset-x-0 top-0 flex h-[5px]">
        <i className="flex-1" style={{ background: teamColor(g.home) }} />
        <i className="flex-1" style={{ background: teamColor(g.away) }} />
      </span>
      <Link
        to={`/jogos/${g.id}`}
        aria-label={`Abrir o jogo ${g.home} contra ${g.away}`}
        className="block px-5 pb-4 pt-6 hover:bg-fg/[0.03]"
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <span className="flex flex-col items-center gap-2">
            <Ring abbr={g.home} />
            <b className="font-display text-3xl leading-none">{g.home}</b>
          </span>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">vs</span>
          <span className="flex flex-col items-center gap-2">
            <Ring abbr={g.away} />
            <b className="font-display text-3xl leading-none">{g.away}</b>
          </span>
        </div>
        <p className="mt-4 rounded-full bg-raised px-4 py-1.5 text-center text-sm font-semibold">
          {live ? <span className="text-up">Em andamento · </span> : done ? <span className="text-muted">Encerrado · </span> : null}
          {time ?? 'Horário a definir'}
          {nextDay && <span className="ml-1 text-xs font-normal text-muted">(dia {nextDay})</span>}
        </p>
      </Link>
    </li>
  )
}

function Ring({ abbr }: { abbr: string }) {
  return (
    <span
      className="grid h-[76px] w-[76px] place-items-center rounded-full border-[3px] bg-raised"
      style={{ borderColor: teamColor(abbr) }}
    >
      <TeamLogo abbr={abbr} size={52} />
    </span>
  )
}
