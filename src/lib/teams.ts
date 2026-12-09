export interface TeamInfo {
  id: number
  name: string
}

const TEAMS: Record<string, TeamInfo> = {
  ATL: { id: 1610612737, name: 'Atlanta Hawks' },
  BOS: { id: 1610612738, name: 'Boston Celtics' },
  CLE: { id: 1610612739, name: 'Cleveland Cavaliers' },
  NOP: { id: 1610612740, name: 'New Orleans Pelicans' },
  CHI: { id: 1610612741, name: 'Chicago Bulls' },
  DAL: { id: 1610612742, name: 'Dallas Mavericks' },
  DEN: { id: 1610612743, name: 'Denver Nuggets' },
  GSW: { id: 1610612744, name: 'Golden State Warriors' },
  HOU: { id: 1610612745, name: 'Houston Rockets' },
  LAC: { id: 1610612746, name: 'LA Clippers' },
  LAL: { id: 1610612747, name: 'Los Angeles Lakers' },
  MIA: { id: 1610612748, name: 'Miami Heat' },
  MIL: { id: 1610612749, name: 'Milwaukee Bucks' },
  MIN: { id: 1610612750, name: 'Minnesota Timberwolves' },
  BKN: { id: 1610612751, name: 'Brooklyn Nets' },
  NYK: { id: 1610612752, name: 'New York Knicks' },
  ORL: { id: 1610612753, name: 'Orlando Magic' },
  IND: { id: 1610612754, name: 'Indiana Pacers' },
  PHI: { id: 1610612755, name: 'Philadelphia 76ers' },
  PHX: { id: 1610612756, name: 'Phoenix Suns' },
  POR: { id: 1610612757, name: 'Portland Trail Blazers' },
  SAC: { id: 1610612758, name: 'Sacramento Kings' },
  SAS: { id: 1610612759, name: 'San Antonio Spurs' },
  OKC: { id: 1610612760, name: 'Oklahoma City Thunder' },
  TOR: { id: 1610612761, name: 'Toronto Raptors' },
  UTA: { id: 1610612762, name: 'Utah Jazz' },
  MEM: { id: 1610612763, name: 'Memphis Grizzlies' },
  WAS: { id: 1610612764, name: 'Washington Wizards' },
  DET: { id: 1610612765, name: 'Detroit Pistons' },
  CHA: { id: 1610612766, name: 'Charlotte Hornets' },
}

// Siglas alternativas que costumam aparecer em planilhas e sites de estatística
const ALIAS: Record<string, string> = {
  GS: 'GSW', NO: 'NOP', NY: 'NYK', SA: 'SAS', PHO: 'PHX', BRK: 'BKN', CHO: 'CHA', UTAH: 'UTA',
}

// Sigla oficial (CHO → CHA, BRK → BKN...). Igual à função canon_team do banco.
export function canonTeam(abbr: string): string {
  const key = abbr.trim().toUpperCase()
  return ALIAS[key] ?? key
}

export function teamInfo(abbr: string): TeamInfo | undefined {
  const key = abbr.toUpperCase()
  return TEAMS[ALIAS[key] ?? key]
}

export function logoSources(abbr: string): string[] {
  const info = teamInfo(abbr)
  return info ? [`/logos/${info.id}`, `https://cdn.nba.com/logos/nba/${info.id}/global/D/logo.svg`] : []
}
