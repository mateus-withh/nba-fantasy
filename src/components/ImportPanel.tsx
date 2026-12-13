import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { parseImport } from '@/lib/importPlayers'

export default function ImportPanel() {
  const importMany = usePlayers((s) => s.importMany)
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }

  async function run() {
    setDone(null)
    const { rows, errors } = parseImport(text)
    setErrors(errors)
    if (errors.length || !rows.length) return
    setBusy(true)
    const err = await importMany(rows)
    setBusy(false)
    if (err) return setErrors([err])
    setDone(`${rows.length} jogadores importados.`)
    setText('')
  }

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>
        Cole JSON ou CSV com as colunas nome, time, posicao e preco (e posicao2, opcional, para quem joga em duas posições). Jogadores que já existem no mesmo time
        têm a posição e o preço atualizados.
      </p>
      <input type="file" accept=".csv,.json,.txt" onChange={onFile} />
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        className="input font-mono text-xs"
        placeholder={'nome,time,posicao,preco\nNikola Jokic,DEN,C,11000'}
      />
      <button
        onClick={() => void run()}
        disabled={busy}
        className="btn"
      >
        Importar jogadores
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
