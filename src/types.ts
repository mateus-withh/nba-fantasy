export type Role = 'admin' | 'user'

export interface Profile {
  id: string
  display_name: string
  role: Role
  created_at: string
}

export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C'

export interface Player {
  id: string
  name: string
  nba_team: string
  position: Position
  position2: Position | null
  price: number
  nba_id: number | null
  active: boolean
  created_at: string
}

export type SlotKey = Position | 'SIXTH'

export interface Wallet {
  user_id: string
  cash: number
}

export interface RosterSlot {
  user_id: string
  slot: SlotKey
  player_id: string
}

export type BidStatus = 'open' | 'accepted' | 'rejected' | 'cancelled' | 'expired'

export interface Bid {
  id: string
  bidder_id: string
  owner_id: string
  player_id: string
  slot: SlotKey
  amount: number
  fee?: number | null // taxa de compra reservada junto com o lance
  status: BidStatus
  created_at: string
  resolved_at: string | null
}

export interface Round {
  id: string
  number: number
  starts_on: string
  lock_at: string
  status: 'scheduled' | 'closed'
  closed_at: string | null
  created_at: string
}

export interface RoundStat {
  round_id: string
  player_id: string
  games: number
  points: number
  rebounds: number
  assists: number
  steals: number
  blocks: number
  turnovers: number
  fantasy: number
}

export interface RoundScore {
  round_id: string
  user_id: string
  slot: SlotKey
  player_id: string
  fantasy: number
  games: number
}

/** Um jogo lançado e quem levou os pontos (user_id vazio = jogador sem dono na hora do jogo) */
export interface GameOwner {
  game_log_id: string
  round_id: string
  player_id: string
  game_date: string
  cutoff: string
  points: number
  rebounds: number
  assists: number
  steals: number
  blocks: number
  turnovers: number
  fantasy: number
  user_id: string | null
  slot: SlotKey | null
  /** Adversário gravado ao lançar o jogo (fase19); null em bancos sem a fase19 ou sem jogo no calendário */
  opponent?: string | null
  is_home?: boolean | null
}

export interface PriceChange {
  id: string
  player_id: string
  round_id: string
  old_price: number
  new_price: number
  round_avg: number
  created_at: string
}

export interface ValuationSettings {
  factor: number
  weight_new: number
  max_step: number
}

export interface TransactionRow {
  id: string
  user_id: string
  type: 'buy' | 'sell' | 'bid_buy' | 'bid_sell' | 'income' | 'fee' | 'catchup'
  player_id: string | null
  round_id?: string | null
  amount: number
  created_at: string
}

export interface ScoringWeights {
  position: Position
  points: number
  rebounds: number
  assists: number
  steals: number
  blocks: number
  turnovers: number
}

export interface Team {
  abbr: string
  name: string
  nba_id: number
  conference: 'Leste' | 'Oeste'
}

export interface PlayerTransfer {
  id: string
  player_id: string
  from_team: string
  to_team: string
  note: string | null
  moved_at: string
}

export interface Game {
  id: string
  game_date: string
  home: string
  away: string
  tipoff: string | null
}
