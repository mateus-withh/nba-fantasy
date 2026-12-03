import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { usePrices } from '@/store/prices'

const field = 'input mt-1'

export default function ValuationSettings() {
  const { settings, loadSettings, saveSettings } = usePrices()
  const [factor, setFactor] = useState('')
  const [weight, setWeight] = useState('')
  const [step, setStep] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  useEffect(() => {
    if (!settings) return
    setFactor(String(settings.factor))
    setWeight(String(Math.round(settings.weight_new * 100)))
    setStep(String(settings.max_step))
  }, [settings])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const f = Number(factor)
    const w = Number(weight)
    const s = Number(step)
    if (!(f > 0)) return setMsg('O fator precisa ser maior que zero.')
    if (!(w >= 0 && w <= 100)) return setMsg('O peso da rodada vai de 0 a 100%.')
    if (!Number.isInteger(s) || s < 100 || s % 100 !== 0) {
      return setMsg('A variação máxima deve ser múltiplo de 100, a partir de 100.')
    }
    const err = await saveSettings({ factor: f, weight_new: w / 100, max_step: s })
    setMsg(err ?? 'Parâmetros salvos. Valem a partir do próximo fechamento de rodada.')
  }

  return (
    <details className="mt-6 card p-4">
      <summary className="cursor-pointer font-semibold">Parâmetros de valorização</summary>
      <form onSubmit={submit} className="mt-3 space-y-3 text-sm">
        <p>
          Com fator 200, um jogador que faz 25 pontos fantasy por jogo vale 5.000 Hoops e um de 55 vale 11.000 Hoops. O peso da
          rodada define quanto o último desempenho pesa na média, e a variação máxima limita quanto um preço muda
          numa única rodada.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            Fator (Hoops por ponto fantasy médio)
            <input type="number" min={1} className={field} value={factor} onChange={(e) => setFactor(e.target.value)} />
          </label>
          <label>
            Peso da rodada (%)
            <input
              type="number"
              min={0}
              max={100}
              className={field}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </label>
          <label>
            Variação máxima por rodada (Hoops)
            <input type="number" min={100} step={100} className={field} value={step} onChange={(e) => setStep(e.target.value)} />
          </label>
        </div>
        <button type="submit" className="btn">
          Salvar parâmetros
        </button>
        {msg && (
          <p role="status" className="font-medium">
            {msg}
          </p>
        )}
      </form>
    </details>
  )
}
