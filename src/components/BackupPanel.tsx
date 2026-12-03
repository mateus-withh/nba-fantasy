import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { buildBackup, validateBackup } from '@/lib/backup'

export default function BackupPanel() {
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
    setMsg(null)
    try {
      const data = await buildBackup()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `backup-fantasy-nba-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      setMsg('Backup baixado.')
    } catch {
      setMsg('Não foi possível gerar o backup. Tente de novo.')
    }
    setBusy(false)
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    let data: unknown
    try {
      data = JSON.parse(await file.text())
    } catch {
      return setMsg('Arquivo inválido: não é um JSON.')
    }
    const problem = validateBackup(data)
    if (problem) return setMsg(problem)

    const ok = window.confirm(
      'Restaurar este backup substitui TODOS os dados do jogo (jogadores, elencos, caixas, rodadas, lances e histórico). Logins e perfis não mudam. Baixe um backup atual antes. Continuar?',
    )
    if (!ok) return

    setBusy(true)
    const { error } = await supabase.rpc('restore_backup', { p_data: data })
    setBusy(false)
    if (error) {
      return setMsg(error.code === 'P0001' ? error.message : 'Não foi possível restaurar. Nada foi alterado.')
    }
    setMsg('Backup restaurado. Recarregando…')
    setTimeout(() => window.location.reload(), 800)
  }

  return (
    <details className="card mt-6 p-4">
      <summary className="font-semibold">Backup e restauração</summary>
      <div className="mt-3 space-y-4 text-sm">
        <p>
          O backup é um arquivo JSON com todos os dados do jogo. Restaurar substitui tudo pelo conteúdo do arquivo
          e só funciona no mesmo projeto Supabase, porque logins e perfis ficam de fora.
        </p>
        <button onClick={() => void download()} disabled={busy} className="btn">
          Baixar backup
        </button>
        <div className="border-t border-line pt-4">
          <label className="block text-muted">
            Restaurar de um arquivo de backup
            <input type="file" accept=".json,application/json" onChange={restore} disabled={busy} className="mt-2 block" />
          </label>
        </div>
        {msg && (
          <p role="status" className="font-medium">
            {msg}
          </p>
        )}
      </div>
    </details>
  )
}
