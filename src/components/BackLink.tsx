import { Link, useNavigate } from 'react-router-dom'

// Volta para a tela anterior do app (mantém filtros e rolagem); se a página foi aberta direto, vai para o destino padrão
export default function BackLink({ fallback, label }: { fallback: string; label: string }) {
  const navigate = useNavigate()
  const canGoBack = typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0
  return (
    <Link
      to={fallback}
      className="link inline-flex items-center gap-1 text-sm"
      onClick={(e) => {
        if (canGoBack) {
          e.preventDefault()
          navigate(-1)
        }
      }}
    >
      ← {canGoBack ? 'Voltar' : label}
    </Link>
  )
}
