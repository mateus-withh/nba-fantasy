import { supabase } from '@/lib/supabase'

const TABLES: Record<string, string[]> = {
  players: ['id'],
  rounds: ['number'],
  wallets: ['user_id'],
  roster_slots: ['user_id', 'slot'],
  transactions: ['id'],
  bids: ['id'],
  round_stats: ['round_id', 'player_id'],
  round_scores: ['round_id', 'user_id', 'slot', 'player_id'],
  game_logs: ['game_date', 'id'],
  ownership_periods: ['from_at', 'id'],
  price_history: ['id'],
  player_transfers: ['moved_at', 'id'],
  games: ['game_date', 'id'],
  valuation_settings: ['id'],
  scoring_weights: ['position'],
}

async function fetchAll(table: string, order: string[]) {
  const rows: unknown[] = []
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select('*')
    for (const col of order) q = q.order(col)
    const { data, error } = await q.range(from, from + 999)
    if (error) throw new Error(`Falha ao ler ${table}`)
    rows.push(...(data ?? []))
    if (!data || data.length < 1000) return rows
  }
}

export async function buildBackup() {
  const out: Record<string, unknown> = { app: 'fantasy-nba', version: 1, exported_at: new Date().toISOString() }
  for (const [table, order] of Object.entries(TABLES)) out[table] = await fetchAll(table, order)
  return out
}

export function validateBackup(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return 'Arquivo inválido.'
  const d = data as Record<string, unknown>
  if (d.app !== 'fantasy-nba' || d.version !== 1) return 'Esse arquivo não é um backup do Fantasy NBA.'
  for (const table of Object.keys(TABLES)) {
    if ((['scoring_weights', 'player_transfers', 'games', 'game_logs', 'ownership_periods'].includes(table)) && d[table] === undefined) continue // backups antigos
    if (!Array.isArray(d[table])) return `Backup incompleto: falta a tabela ${table}.`
  }
  return null
}
