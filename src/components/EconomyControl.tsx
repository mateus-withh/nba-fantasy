import { useState } from 'react'
import { incomeOf } from '@/lib/economy'
import type { Economy } from '@/lib/economy'
import { hoops } from '@/lib/money'
import { useGames } from '@/store/games'

const FIELDS: { key: keyof Economy; label: string; hint: string; step: number }[] = [
  { key: 'income_per_point', label: 'Hoops por ponto', hint: 'Quanto cada ponto fantasy que contou para você rende ao fechar a rodada.', step: 0.5 },
  { key: 'income_cap', label: 'Limite de pontos (cheio)', hint: 'Até aqui cada ponto paga o valor cheio.', step: 50 },
  { key: 'income_over_factor', label: 'Acima do limite paga', hint: 'Fração do valor por ponto depois do limite (0,5 = metade).', step: 0.05 },
  { key: 'buy_fee_pct', label: 'Taxa de compra (%)', hint: 'Cobrada em toda compra, direta ou por lance. Esse dinheiro sai do jogo.', step: 0.5 },
]

export default function EconomyControl() {
  const { eco, saveEconomy } = useGames()
  const [draft, setDraft] = useState<Record<keyof Economy, string>>({
    income_per_point: String(eco.income_per_point),
    income_cap: String(eco.income_cap),
    income_over_factor: String(eco.income_over_factor),
    buy_fee_pct: String(eco.buy_fee_pct),
  })
  const [msg, setMsg] = useState<string | null>(null)

  const num = (k: keyof Economy) => Number(String(draft[k]).replace(',', '.'))
  const next: Economy = {
    income_per_point: num('income_per_point'),
    income_cap: Math.round(num('income_cap')),
    income_over_factor: num('income_over_factor'),
    buy_fee_pct: num('buy_fee_pct'),
  }
  const valid =
    Object.values(next).every((v) => Number.isFinite(v) && v >= 0) && next.income_over_factor <= 1 && next.buy_fee_pct <= 20

  async function save() {
    setMsg(null)
    const err = await saveEconomy(next)
    setMsg(err ?? 'Salvo. Vale para as próximas compras e para o próximo fechamento de rodada.')
  }

  return (
    <section className="card mt-8 p-5">
      <h2 className="font-display text-2xl">Economia</h2>
      <p className="mt-1 text-sm text-muted">
        Ao fechar a rodada, cada um recebe Hoops pelos pontos fantasy que contaram para ele. Toda compra paga uma taxa.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.key} className="text-sm">
            <span className="font-semibold">{f.label}</span>
            <input
              className="input mt-1 w-full"
              inputMode="decimal"
              value={draft[f.key]}
              step={f.step}
              onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
            />
            <span className="mt-1 block text-xs text-muted">{f.hint}</span>
          </label>
        ))}
      </div>
      {valid && (
        <p className="mt-4 text-sm text-muted">
          Exemplos: 300 pontos rendem {hoops(incomeOf(300, next))}, 500 rendem {hoops(incomeOf(500, next))} e 800 rendem{' '}
          {hoops(incomeOf(800, next))}.
        </p>
      )}
      <div className="mt-4 flex items-center gap-3">
        <button className="btn btn-sm" disabled={!valid} onClick={() => void save()}>
          Salvar
        </button>
        {msg && <span role="status" className="text-sm">{msg}</span>}
      </div>
    </section>
  )
}
