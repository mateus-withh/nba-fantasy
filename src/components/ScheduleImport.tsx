import { useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { parseSchedule, scheduleTemplate } from '@/lib/schedule'
import { useGames } from '@/store/games'

export default function ScheduleImport() {
  const total = useGames((s) => s.games.length)
  const importMany = useGames((s) => s.importMany)
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tz, setTz] = useState('America/New_York')

  useEffect(() => {
    void supabase
      .from('app_settings')
      .select('tipoff_tz')
      .eq('id', true)
      .maybeSingle()
      .then(({ data }) => data && setTz((data as { tipoff_tz: string }).tipoff_tz))
  }, [])

  async function changeTz(value: string) {
    const prev = tz
    setTz(value)
    const { error } = await supabase.from('app_settings').update({ tipoff_tz: value }).eq('id', true)
    if (!error) void useGames.getState().load()
    if (error) {
      setTz(prev)
      setErrors(['Não foi possível salvar o fuso. Rode o fase13.sql no Supabase.'])
    }
  }

  function download() {
    const blob = new Blob([scheduleTemplate()], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'modelo-calendario.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }

  async function run() {
    setDone(null)
    const { rows, errors } = parseSchedule(text)
    setErrors(errors)
    if (errors.length || !rows.length) {
      if (!errors.length) setErrors(['Nenhum jogo para importar.'])
      return
    }
    setBusy(true)
    const err = await importMany(rows)
    setBusy(false)
    if (err) return setErrors([err])
    setDone(`${rows.length} jogos importados.`)
    setText('')
  }

  return (
    <section className="card mt-8 p-5">
      <h2 className="font-display text-2xl">Calendário de jogos</h2>
      <p className="mt-1 text-sm text-muted">
        {total} {total === 1 ? 'jogo cadastrado' : 'jogos cadastrados'}. Aparece em "Próximos jogos" na página do
        jogador e no número de jogos da rodada no mercado.
      </p>
      <div className="mt-3 space-y-3 text-sm">
        <p>
          Cole uma linha por jogo: <code>data;mandante;visitante;horario</code>. A data pode ser 2026-12-10 ou
          10/12/2026, e o horário é opcional. Importar de novo um jogo que já existe só atualiza o horário.
        </p>
        <label className="block">
          Fuso dos horários do calendário
          <select className="input mt-1" value={tz} onChange={(e) => void changeTz(e.target.value)}>
            <option value="America/New_York">Costa Leste dos EUA (ET), como a NBA divulga</option>
            <option value="America/Sao_Paulo">Horário de Brasília</option>
          </select>
          <span className="text-muted">
            O mercado fecha no primeiro jogo de cada dia e reabre 3 horas depois do início do último. Dia sem horário
            no calendário fica com o mercado aberto.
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
          onChange={(e) => setText(e.target.value)}
          rows={6}
          className="input font-mono text-xs"
          placeholder={'data;mandante;visitante;horario'}
        />
        <button onClick={() => void run()} disabled={busy} className="btn">
          Importar calendário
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
    </section>
  )
}
