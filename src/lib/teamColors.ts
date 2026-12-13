// Cor principal de cada time (usada no fundo das cartas do elenco)
export const TEAM_COLOR: Record<string, string> = {
  ATL: '#c8102e', BOS: '#007a33', BKN: '#3a3a3a', CHA: '#00788c', CHI: '#ce1141', CLE: '#860038',
  DAL: '#0064b1', DEN: '#1b3a6b', DET: '#c8102e', GSW: '#1d428a', HOU: '#ce1141', IND: '#002d62',
  LAC: '#c8102e', LAL: '#552583', MEM: '#5d76a9', MIA: '#98002e', MIL: '#00471b', MIN: '#236192',
  NOP: '#0c2340', NYK: '#006bb6', OKC: '#007ac1', ORL: '#0077c0', PHI: '#006bb6', PHX: '#e56020',
  POR: '#e03a3e', SAC: '#5a2d81', SAS: '#707174', TOR: '#ce1141', UTA: '#4e008e', WAS: '#002b5c',
}
export const teamColor = (team?: string | null) => (team && TEAM_COLOR[team]) || '#1e2b9a'
