import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        stroke="#ff8a2a"
        strokeOpacity=".1"
        strokeWidth="2"
      >
        <circle cx="600" cy="400" r="150" />
        <line x1="600" y1="0" x2="600" y2="800" />
        <path d="M0 140 H190 A380 380 0 0 1 190 660 H0" />
        <path d="M1200 140 H1010 A380 380 0 0 0 1010 660 H1200" />
      </svg>

      <section className="card relative w-full max-w-sm p-8 shadow-2xl shadow-black/40">
        <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-accent" aria-hidden>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2v20M5 5c4 3 4 11 0 14M19 5c-4 3-4 11 0 14" />
        </svg>
        <h1 className="font-display mt-4 text-5xl">Fantasy NBA</h1>
        <p className="mt-2 text-muted">Entre com o e-mail da sua conta.</p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          <label className="block text-sm text-muted">
            E-mail
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input mt-1 text-fg"
            />
          </label>
          <label className="block text-sm text-muted">
            Senha
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input mt-1 text-fg"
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
