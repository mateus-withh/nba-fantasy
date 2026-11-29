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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-maple px-6 text-ink">
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        stroke="#1e3a8a"
        strokeOpacity=".25"
        strokeWidth="3"
      >
        <rect x="60" y="40" width="1080" height="720" />
        <path d="M60 140 H250 A360 360 0 0 1 250 660 H60" />
        <rect x="60" y="290" width="380" height="220" />
        <circle cx="440" cy="400" r="110" />
        <circle cx="1140" cy="400" r="110" />
      </svg>

      <section className="relative w-full max-w-sm bg-key p-8 text-white outline outline-2 -outline-offset-8 outline-white/60">
        <h1 className="font-display text-5xl">Fantasy NBA</h1>
        <p className="mt-2 text-white/80">Entre com o e-mail da sua conta.</p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          <label className="block text-sm">
            E-mail
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full border border-white/50 bg-white/10 px-3 py-2 text-white"
            />
          </label>
          <label className="block text-sm">
            Senha
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full border border-white/50 bg-white/10 px-3 py-2 text-white"
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-maple">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 bg-maple py-2.5 font-semibold text-ink disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}
            Entrar
          </button>
        </form>
      </section>
    </main>
  )
}
