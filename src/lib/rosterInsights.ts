import { addDays, playsIn, todayISO } from '@/lib/schedule'
import type { Game, Player, Round } from '@/types'

export interface StatRow {
  round_id: string
  player_id: string
  games: number
  fantasy: number
}

export interface PlayerInsight {
  player: Player
  avg: number | null // fantasy por jogo em todas as rodadas
  lastRoundAvg: number | null // fantasy por jogo na última rodada fechada em que jogou
  roundGames: number // jogos da rodada atual que contaram para o dono
  roundPoints: number // fantasy da rodada atual que contou para o dono
  schedule: Game[] // todos os jogos do time na semana da rodada
  remaining: Game[] // jogos da semana que ainda não aconteceram (hoje em diante)
  next: Game | null
}

export function weekOf(round: Round | undefined) {
  return round ? { from: round.starts_on, to: addDays(round.starts_on, 6) } : null
}

export function buildInsight(
  player: Player,
  stats: StatRow[],
  rounds: Round[],
  round: Round | undefined,
  games: Game[],
  counted?: { games: number; points: number },
): PlayerInsight {
  const mine = stats.filter((s) => s.player_id === player.id && s.games > 0)
  const totalGames = mine.reduce((sum, s) => sum + s.games, 0)
  const totalFantasy = mine.reduce((sum, s) => sum + s.fantasy, 0)

  const closed = rounds.filter((r) => r.status === 'closed').sort((a, b) => b.number - a.number)
  const last = closed.map((r) => mine.find((s) => s.round_id === r.id)).find(Boolean)

  const week = weekOf(round)
  const schedule = week
    ? games.filter((g) => playsIn(g, player.nba_team) && g.game_date >= week.from && g.game_date <= week.to)
    : []
  const today = todayISO()
  const upcoming = games.filter((g) => playsIn(g, player.nba_team) && g.game_date >= today)

  return {
    player,
    avg: totalGames ? totalFantasy / totalGames : null,
    lastRoundAvg: last ? last.fantasy / last.games : null,
    roundGames: counted?.games ?? 0,
    roundPoints: counted?.points ?? 0,
    schedule,
    remaining: schedule.filter((g) => g.game_date >= today),
    next: upcoming[0] ?? null,
  }
}
