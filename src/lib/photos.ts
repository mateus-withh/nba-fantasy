// Aceita o número do jogador ou o link da página dele (nba.com/player/2544/lebron-james)
export function parseNbaId(raw: string): number | null {
  const s = raw.trim()
  const m = s.match(/player\/(\d+)/) ?? s.match(/^(\d{3,9})$/)
  return m ? Number(m[1]) : null
}

// 1º o caminho do próprio app (vercel.json), 2º o CDN da NBA direto. `large` é a foto grande do carrossel.
export const headshotSources = (id: number, large = false) =>
  large
    ? [`/headshots-lg/${id}`, `https://cdn.nba.com/headshots/nba/latest/1040x760/${id}.png`]
    : [`/headshots/${id}`, `https://cdn.nba.com/headshots/nba/latest/260x190/${id}.png`]
