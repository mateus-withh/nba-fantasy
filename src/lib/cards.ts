import type { GameOwner } from '@/types'

export type CardScope = 'day' | 'round'
export type CardKind = 'jogo' | 'pts' | 'ast' | 'reb' | 'def' | 'lider'

export interface HighlightCard {
  id: string
  scope: CardScope
  kind: CardKind
  userId: string
  playerId: string
  roundId: string
  /** Data do jogo (cartas do dia) */
  date: string | null
  value: number
  sub: string
}

type Row = Pick<GameOwner, 'round_id' | 'player_id' | 'game_date' | 'points' | 'rebounds' | 'assists' | 'steals' | 'blocks' | 'fantasy' | 'user_id'>

const KINDS: { kind: CardKind; get: (r: Row) => number }[] = [
  { kind: 'jogo', get: (r) => r.fantasy },
  { kind: 'pts', get: (r) => r.points },
  { kind: 'ast', get: (r) => r.assists },
  { kind: 'reb', get: (r) => r.rebounds },
  { kind: 'def', get: (r) => r.steals + r.blocks },
]

const dec = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

function line(r: Pick<Row, 'points' | 'rebounds' | 'assists'>) {
  return `${r.points} PTS · ${r.rebounds} REB · ${r.assists} AST`
}

/**
 * Cartas de destaque, calculadas dos jogos lançados. Cada carta vai para quem era dono do jogador
 * na hora do jogo (user_id de game_owners). Jogador livre não gera carta.
 * - Do dia: melhor jogo, cestinha, garçom, reboteiro e muralha de cada data.
 * - Da rodada: líder (fantasy somado), cestinha, garçom, reboteiro e muralha; vai para quem teve
 *   mais da estatística do jogador na rodada.
 */
export function buildCards(rows: Row[]): HighlightCard[] {
  const cards: HighlightCard[] = []

  // Do dia
  const byDate = new Map<string, Row[]>()
  for (const r of rows) byDate.set(r.game_date, [...(byDate.get(r.game_date) ?? []), r])
  for (const [date, list] of byDate) {
    for (const { kind, get } of KINDS) {
      const best = list.reduce<Row | null>((b, r) => (get(r) > 0 && (!b || get(r) > get(b)) ? r : b), null)
      if (!best || !best.user_id) continue
      cards.push({
        id: `day:${kind}:${date}`,
        scope: 'day',
        kind,
        userId: best.user_id,
        playerId: best.player_id,
        roundId: best.round_id,
        date,
        value: get(best),
        sub: kind === 'def' ? `${best.steals} STL · ${best.blocks} BLK` : line(best),
      })
    }
  }

  // Da rodada
  const byRound = new Map<string, Row[]>()
  for (const r of rows) byRound.set(r.round_id, [...(byRound.get(r.round_id) ?? []), r])
  const totals: { kind: CardKind; get: (r: Row) => number }[] = [{ kind: 'lider', get: (r) => r.fantasy }, ...KINDS.slice(1)]
  for (const [roundId, list] of byRound) {
    const perPlayer = new Map<string, Row[]>()
    for (const r of list) perPlayer.set(r.player_id, [...(perPlayer.get(r.player_id) ?? []), r])
    for (const { kind, get } of totals) {
      let best: { pid: string; total: number; games: number } | null = null
      for (const [pid, g] of perPlayer) {
        const total = g.reduce((s, r) => s + get(r), 0)
        if (total > 0 && (!best || total > best.total)) best = { pid, total, games: g.length }
      }
      if (!best) continue
      const games = perPlayer.get(best.pid) ?? []
      const byUser = new Map<string, number>()
      for (const r of games) if (r.user_id) byUser.set(r.user_id, (byUser.get(r.user_id) ?? 0) + get(r))
      let owner: string | null = null
      let ownerTotal = 0
      for (const [u, t] of byUser) if (t > ownerTotal) (owner = u), (ownerTotal = t)
      if (!owner) continue
      const sum = (f: (r: Row) => number) => games.reduce((s, r) => s + f(r), 0)
      cards.push({
        id: `round:${kind}:${roundId}`,
        scope: 'round',
        kind,
        userId: owner,
        playerId: best.pid,
        roundId,
        date: null,
        value: best.total,
        sub:
          kind === 'def'
            ? `${sum((r) => r.steals)} STL · ${sum((r) => r.blocks)} BLK · ${best.games} ${best.games === 1 ? 'jogo' : 'jogos'}`
            : `${best.games} ${best.games === 1 ? 'jogo' : 'jogos'} · ${dec(sum((r) => r.points))} PTS`,
      })
    }
  }
  return cards
}

export const CARD_LABEL: Record<CardKind, { day: string; round: string; unit: string }> = {
  jogo: { day: 'Melhor jogo do dia', round: 'Melhor jogo', unit: 'fantasy' },
  lider: { day: 'Líder', round: 'Líder da rodada', unit: 'fantasy' },
  pts: { day: 'Cestinha do dia', round: 'Cestinha', unit: 'pontos' },
  ast: { day: 'Garçom do dia', round: 'Garçom', unit: 'assist.' },
  reb: { day: 'Reboteiro do dia', round: 'Reboteiro', unit: 'rebotes' },
  def: { day: 'Muralha do dia', round: 'Muralha', unit: 'roub+bloq' },
}
