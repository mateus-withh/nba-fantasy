import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { useRounds } from '@/store/rounds'
import { parseStats, statsTemplate } from '@/lib/importStats'

export default function StatsImport({ roundId }: { roundId: string }) {
  const players = usePlayers((s) => s.players)
  const saveStats = useRounds((s) => s.saveStats)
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

  async function run() {
    setDone(null)
    const { rows, errors } = parseStats(text, players)
    setErrors(errors)
    if (errors.length || !rows.length) {
      if (!errors.length) setErrors(['Nenhuma linha com estatísticas para importar.'])
      return
    }
    setBusy(true)
    const err = await saveStats(roundId, rows)
    setBusy(false)
    if (err) return setErrors([err])
    setDone(`${rows.length} jogadores atualizados.`)
    setText('')
  }

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>
        Baixe o modelo, preencha com os totais da semana (jogos, PTS, REB, AST, STL, BLK e TOV) e cole de volta aqui.
        Linhas zeradas são ignoradas, e quem já tem estatística na rodada é atualizado.
      </p>
      <button type="button" onClick={download} className="link">
        Baixar modelo
      </button>
      <div>
        <input type="file" accept=".csv,.txt" onChange={onFile} />
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        className="input font-mono text-xs"
        placeholder={'nome;time;jogos;pts;reb;ast;stl;blk;tov'}
      />
      <button
        onClick={() => void run()}
        disabled={busy}
        className="btn"
      >
        Importar estatísticas
      </button>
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
