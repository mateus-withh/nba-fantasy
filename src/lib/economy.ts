// Regras de renda e taxa (os valores ficam em app_settings e o admin ajusta na tela Rodadas).
// As contas aqui espelham as funções buy_fee e income_for do fase17.sql.
export interface Economy {
  income_per_point: number // Hoops por ponto fantasy, até o limite
  income_cap: number // pontos pagos cheios; o que passa paga menos
  income_over_factor: number // fração do valor por ponto acima do limite (0.5 = metade)
  buy_fee_pct: number // taxa em % sobre toda compra
  catchup_pct: number // bônus de quem fica atrás: % do valor em Hoops da diferença de pontos
  catchup_cap: number // teto do bônus por rodada, em Hoops
  catchup_min_gap: number // diferença mínima de pontos para pagar bônus
}

export const DEFAULT_ECONOMY: Economy = {
  income_per_point: 3,
  income_cap: 400,
  income_over_factor: 0.5,
  buy_fee_pct: 2,
  catchup_pct: 25,
  catchup_cap: 500,
  catchup_min_gap: 20,
}

export const feeOf = (amount: number, eco: Economy) => Math.round((amount * eco.buy_fee_pct) / 100)

export function incomeOf(points: number, eco: Economy) {
  const p = Math.max(points, 0)
  const full = Math.min(p, eco.income_cap)
  const over = Math.max(p - eco.income_cap, 0)
  return Math.round(full * eco.income_per_point + over * eco.income_per_point * eco.income_over_factor)
}

/** Bônus de reequilíbrio de quem ficou atrás: espelha catchup_for do fase22.sql. */
export function catchupOf(gap: number, eco: Economy) {
  if (!(gap > 0) || gap < eco.catchup_min_gap) return 0
  return Math.min(Math.round((gap * eco.income_per_point * eco.catchup_pct) / 100), eco.catchup_cap)
}

/** Quem vendeu (venda direta) um jogador há menos de 24h e o compra de volta não paga taxa.
 *  Vale uma vez: se o último movimento dele com esse jogador não for a venda, não vale. */
export function rebuyFree(
  tx: { user_id: string; type: string; player_id?: string | null; created_at: string }[],
  me: string | undefined,
  playerId: string,
  now = Date.now(),
) {
  if (!me) return false
  const last = tx
    .filter((t) => t.user_id === me && t.player_id === playerId && ['buy', 'sell', 'bid_buy', 'bid_sell'].includes(t.type))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  return !!last && last.type === 'sell' && now - new Date(last.created_at).getTime() < 24 * 3600_000
}
