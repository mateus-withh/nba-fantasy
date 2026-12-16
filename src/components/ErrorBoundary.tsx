import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

/** Em vez de tela em branco, mostra o erro e deixa recarregar. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro na tela:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="mx-auto max-w-xl px-5 py-16">
        <h1 className="font-display text-3xl">Algo deu errado nesta tela</h1>
        <p className="mt-2 text-sm text-muted">Tente recarregar. Se continuar, mande o texto abaixo para quem cuida do app.</p>
        <pre className="card mt-4 overflow-x-auto whitespace-pre-wrap p-4 text-xs">{this.state.error.message}</pre>
        <div className="mt-4 flex gap-3">
          <button className="btn" onClick={() => window.location.reload()}>
            Recarregar
          </button>
          <a className="btn-ghost" href="/">
            Ir para o Início
          </a>
        </div>
      </main>
    )
  }
}
