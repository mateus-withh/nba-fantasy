import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { parseImport } from '@/lib/importPlayers'

const strip = (v: string) =>
  v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.']/g, '').trim()

export default function ImportPanel() {
  const importMany = usePlayers((s) => s.importMany)
  const existing = usePlayers((s) => s.players)
  const [onlyNew, setOnlyNew] = useState(true)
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
    const parsed = parseImport(text)
    setErrors(parsed.errors)
    if (parsed.errors.length || !parsed.rows.length) return
    // "Só novos": ignora quem já está no app (em qualquer time, pois pode ter sido trocado), sem mexer em preço/posição
    const has = new Set(existing.map((p) => strip(p.name)))
    const rows = onlyNew ? parsed.rows.filter((r) => !has.has(strip(r.name))) : parsed.rows
    const skipped = parsed.rows.length - rows.length
    if (!rows.length) return setDone(`Ninguém novo: os ${skipped} jogadores do arquivo já estão no app.`)
    setBusy(true)
    const err = await importMany(rows)
    setBusy(false)
    if (err) return setErrors([err])
    setDone(`${rows.length} jogadores importados${skipped ? ` (${skipped} já estavam no app e foram mantidos)` : ''}.`)
    setText('')
  }

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p>
        Cole JSON ou CSV com as colunas nome, time, posicao e preco (e posicao2, opcional, para quem joga em duas posições). Com a caixa abaixo desmarcada, jogadores que já existem no mesmo time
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
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
        Só adicionar quem ainda não está no app (não mexe em preço nem posição de quem já existe)
      </label>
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
