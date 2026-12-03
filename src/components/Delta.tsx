export default function Delta({ value }: { value?: number }) {
  if (value === undefined) return <span className="text-muted">—</span>
  if (value === 0) return <span className="text-muted">=</span>
  const abs = Math.abs(value).toLocaleString('pt-BR')
  return value > 0 ? (
    <span className="text-up">
      <span aria-hidden>▲</span>
      <span className="sr-only">Subiu</span> +{abs} Hoops
    </span>
  ) : (
    <span className="text-down">
      <span aria-hidden>▼</span>
      <span className="sr-only">Caiu</span> -{abs} Hoops
    </span>
  )
}
