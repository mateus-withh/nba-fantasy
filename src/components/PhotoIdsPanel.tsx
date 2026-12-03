import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { usePlayers } from '@/store/players'
import { parsePhotoIds, photosTemplate } from '@/lib/importPhotos'

export default function PhotoIdsPanel() {
  const { players, setPhotoIds } = usePlayers()
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function download() {
    const blob = new Blob([photosTemplate(players)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'modelo-fotos.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }

  async function run() {
    setDone(null)
    const { rows, errors } = parsePhotoIds(text, players)
    setErrors(errors)
    if (errors.length) return
    if (!rows.length) return setErrors(['Nenhum ID preenchido para importar.'])
    setBusy(true)
    const err = await setPhotoIds(rows)
    setBusy(false)
    if (err) return setErrors([err])
    setDone(`${rows.length} fotos vinculadas.`)
    setText('')
  }

  return (
    <div className="mt-3 space-y-3 text-sm">
      <p className="font-medium">
        {players.filter((p) => p.nba_id).length} de {players.length} jogadores com ID cadastrado.
      </p>
      <p>
        O ID é o número no link da página do jogador no site da NBA (nba.com/player/2544/lebron-james, o ID é 2544).
        Baixe o modelo, preencha a coluna id (aceita o número ou o link inteiro) e cole de volta. Linhas sem id são
        ignoradas, e os preços não mudam.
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
        rows={5}
        className="input font-mono text-xs"
        placeholder={'nome;time;id'}
      />
      <button onClick={() => void run()} disabled={busy} className="btn">
        Vincular fotos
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
