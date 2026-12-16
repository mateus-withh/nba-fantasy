import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '@/store/auth'
import { useScoring } from '@/store/scoring'
import type { Position } from '@/types'

const NAMES: Record<Position, string> = { PG: 'Armador', SG: 'Ala-armador', SF: 'Ala', PF: 'Ala-pivô', C: 'Pivô' }
const COLS = [
  ['points', 'Pontos'],
  ['rebounds', 'Rebotes'],
  ['assists', 'Assistências'],
  ['steals', 'Roubos'],
  ['blocks', 'Bloqueios'],
  ['turnovers', 'Erros (descontam)'],
] as const
type Key = (typeof COLS)[number][0]

const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

export default function ScoringSettings({ edit = false }: { edit?: boolean }) {
  const isAdmin = useAuth((s) => s.profile?.role === 'admin') && edit
  const { weights, load, save } = useScoring()
  const [draft, setDraft] = useState<Record<string, Record<Key, string>>>({})
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    setDraft(
      Object.fromEntries(
        weights.map((w) => [w.position, Object.fromEntries(COLS.map(([k]) => [k, String(w[k])])) as Record<Key, string>]),
      ),
    )
  }, [weights])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const rows = weights.map((w) => ({
      position: w.position,
      ...(Object.fromEntries(COLS.map(([k]) => [k, Number(draft[w.position]?.[k])])) as Record<Key, number>),
    }))
    if (rows.some((r) => COLS.some(([k]) => !Number.isFinite(r[k]) || r[k] < 0 || r[k] > 10))) {
      return setMsg('Use valores de 0 a 10.')
    }
    const err = await save(rows)
    setMsg(err ?? 'Pesos salvos. As rodadas ainda não fechadas foram recalculadas.')
  }

  return (
    <details className={`card p-4 ${edit ? '' : 'mt-6'}`} open={edit || undefined}>
      <summary className="font-semibold">Pontuação por posição</summary>
      <form onSubmit={submit} className="mt-3 space-y-3 text-sm">
        <p className="text-muted">
          Cada posição pontua com pesos diferentes: o jogador soma pontos, rebotes, assistências, roubos e bloqueios
          vezes o peso da posição dele e perde o valor de &quot;erros&quot; por cada erro.
          {isAdmin && ' Mudar um peso recalcula as rodadas ainda não fechadas. As fechadas não mudam.'}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-line">
                <th className="py-2 pr-3">Posição</th>
                {COLS.map(([k, label]) => (
                  <th key={k} className="py-2 pr-3 text-right">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weights.map((w) => (
                <tr key={w.position} className="border-b border-line">
                  <td className="py-2 pr-3 font-medium">{NAMES[w.position]}</td>
                  {COLS.map(([k]) => (
                    <td key={k} className="num py-2 pr-3 text-right">
                      {isAdmin ? (
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.05}
                          aria-label={`${NAMES[w.position]}, ${k}`}
                          className="input w-20 px-2 py-1 text-center"
                          value={draft[w.position]?.[k] ?? ''}
                          onChange={(e) =>
                            setDraft({ ...draft, [w.position]: { ...draft[w.position], [k]: e.target.value } })
                          }
                        />
                      ) : (
                        fmt(w[k])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isAdmin && (
          <button type="submit" className="btn">
            Salvar pesos
          </button>
        )}
        {msg && (
          <p role="status" className="font-medium">
            {msg}
          </p>
        )}
      </form>
    </details>
  )
}
