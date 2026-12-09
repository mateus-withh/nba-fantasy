import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useRounds } from '@/store/rounds'
import { mergeStats, parseStats, statsTemplate } from '@/lib/importStats'
import type { StatInput } from '@/lib/importStats'

export default function StatsImport({ roundId }: { roundId: string }) {
  const players = usePlayers((s) => s.players)
  const saveStats = useRounds((s) => s.saveStats)
  const current = useRounds((s) => s.stats)
  const [sum, setSum] = useState(true)
  const [preview, setPreview] = useState<StatInput[] | null>(null)
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function download() {
    const blob = new Blob([statsTemplate(players)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'modelo-estatisticas.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }

  function check() {
    setDone(null)
    setPreview(null)
    const { rows, errors } = parseStats(text, players)
    setErrors(errors)
    if (errors.length || !rows.length) {
      if (!errors.length) setErrors(['Nenhuma linha com estatísticas para importar.'])
      return
    }
    setPreview(sum ? mergeStats(rows, current) : rows)
  }

  async function confirm() {
    if (!preview) return
    setBusy(true)
    const err = await saveStats(roundId, preview)
    setBusy(false)
    if (err) return setErrors([err])
    setDone(`${preview.length} jogadores atualizados.`)
    setPreview(null)
    setText('')
  }

  const name = (id: string) => players.find((p) => p.id === id)?.name ?? id
  const before = (id: string) => current.find((c) => c.player_id === id)

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>
        Baixe o modelo, preencha com os totais da semana (jogos, PTS, REB, AST, STL, BLK e TOV) e cole de volta aqui.
        Linhas zeradas são ignoradas.
      </p>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={sum} onChange={(e) => { setSum(e.target.checked); setPreview(null) }} className="mt-1" />
        <span>
          <b>Somar aos valores atuais</b> — suba só os jogos novos e o app acumula. Desmarque para substituir os
          totais (corrigir erro). Subir o mesmo dia duas vezes soma em dobro.
        </span>
      </label>
      <button type="button" onClick={download} className="link">
        Baixar modelo
      </button>
      <div>
        <input type="file" accept=".csv,.txt" onChange={onFile} />
      </div>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setPreview(null) }}
        rows={6}
        className="input font-mono text-xs"
        placeholder={'nome;time;jogos;pts;reb;ast;stl;blk;tov'}
      />
      <button onClick={check} disabled={busy} className="btn">
        Conferir antes de importar
      </button>
      {preview && (
        <div className="space-y-2">
          <p className="font-medium">
            {preview.length} jogadores — {sum ? 'valores já somados' : 'valores substituídos'}. Confira:
          </p>
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left">
                  <th>Jogador</th><th>Jogos</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>TOV</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((r) => {
                  const b = before(r.player_id)
                  const cell = (k: 'games' | 'points' | 'rebounds' | 'assists' | 'steals' | 'blocks' | 'turnovers') =>
                    b ? `${b[k]} → ${r[k]}` : `${r[k]}`
                  return (
                    <tr key={r.player_id}>
                      <td>{name(r.player_id)}</td>
                      <td>{cell('games')}</td><td>{cell('points')}</td><td>{cell('rebounds')}</td>
                      <td>{cell('assists')}</td><td>{cell('steals')}</td><td>{cell('blocks')}</td><td>{cell('turnovers')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <button onClick={() => void confirm()} disabled={busy} className="btn">
            Confirmar importação
          </button>
        </div>
      )}
      {errors.length > 0 && (
        <div role="alert" className="font-medium">
          <p>Corrija estes itens e tente de novo:</p>
          <ul className="list-disc pl-5">
            {errors.slice(0, 8).map((er) => (
              <li key={er}>{er}</li>
            ))}
          </ul>
          {errors.length > 8 && <p>…e mais {errors.length - 8}.</p>}
        </div>
      )}
      {done && <p className="font-medium">{done}</p>}
    </div>
  )
}
