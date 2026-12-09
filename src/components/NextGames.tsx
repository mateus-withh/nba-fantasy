import TeamLogo from '@/components/TeamLogo'
import { addDays, currentRound, playsIn, todayISO } from '@/lib/schedule'
import { teamInfo } from '@/lib/teams'
import { useGames } from '@/store/games'
import { useRounds } from '@/store/rounds'
import type { Player } from '@/types'

const fmt = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })

export default function NextGames({ player }: { player: Player }) {
  const games = useGames((s) => s.games)
  const rounds = useRounds((s) => s.rounds)
  const team = player.nba_team
  const mine = games.filter((g) => playsIn(g, team))
  const upcoming = mine.filter((g) => g.game_date >= todayISO()).slice(0, 5)

  const round = currentRound(rounds)
  const inRound = round
    ? mine.filter((g) => g.game_date >= round.starts_on && g.game_date <= addDays(round.starts_on, 6)).length
    : null

  return (
    <section className="card p-5">
      <h3 className="font-display text-xl">Próximos jogos</h3>
      {round && inRound !== null && mine.length > 0 && (
        <p className="mt-1 text-xs text-muted">
          {inRound} {inRound === 1 ? 'jogo' : 'jogos'} na rodada {round.number}.
        </p>
      )}
      {upcoming.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          {games.length === 0 ? 'O calendário ainda não foi cadastrado.' : 'Nenhum jogo futuro cadastrado para esse time.'}
        </p>
      ) : (
        <ul className="mt-3 text-sm">
          {upcoming.map((g) => {
            const home = g.home === team
            const opp = home ? g.away : g.home
            return (
              <li key={g.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                <span className="w-24 shrink-0 text-xs capitalize text-muted">{fmt(g.game_date)}</span>
                <TeamLogo abbr={opp} size={24} />
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-muted">{home ? 'vs' : '@'}</span> {teamInfo(opp)?.name ?? opp}
                </span>
                {g.tipoff && <span className="num text-xs text-muted">{g.tipoff}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
