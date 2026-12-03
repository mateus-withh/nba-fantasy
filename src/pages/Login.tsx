import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { LogoMark } from '@/components/Shell'
import { useAuth } from '@/store/auth'

export default function Login() {
  const { session, signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setError(await signIn(email.trim(), password))
    setBusy(false)
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="card w-full max-w-sm p-9">
        <LogoMark size={34} />
        <h1 className="font-display mt-5 text-5xl">Fantasy NBA</h1>
        <p className="mt-2 text-muted">Entre com a sua conta para montar o seu time.</p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          <label className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted">
            E-mail
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input mt-2 text-sm normal-case tracking-normal"
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted">
            Senha
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input mt-2 text-sm normal-case tracking-normal"
            />
          </label>

          {error && (
            <p role="alert" className="text-sm">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn w-full">
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}
            Entrar
          </button>
        </form>
      </section>
    </main>
  )
}
