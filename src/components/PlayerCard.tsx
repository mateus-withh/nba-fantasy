import InjuryBadge from '@/components/InjuryBadge'
import { useInjuries } from '@/store/injuries'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Delta from '@/components/Delta'
import TeamLogo from '@/components/TeamLogo'
import { Photo } from '@/components/RosterDeck'
import { splitName } from '@/lib/names'
import { hoops } from '@/lib/money'
import { pct } from '@/lib/shooting'
import { posLabel, positionsOf } from '@/lib/slots'
import { teamColor } from '@/lib/teamColors'
import type { MarketStat } from '@/store/marketStats'
import type { Player } from '@/types'

export interface NextGame {
  opp: string
  home: boolean
  date: string
  tipoff: string | null
}

const dec = (n: number | null | undefined, d = 1) =>
  n == null ? '–' : n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const pctTxt = (p: Parameters<typeof pct>[0]) => {
  const v = pct(p)
  return v == null ? '–' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`
}
const when = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '')
const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

interface Props {
  player: Player
  stat: MarketStat | undefined
  next: NextGame | null
  delta: number | undefined
  /** nome do dono, ou null se estiver livre */
  owner: string | null
  mine: boolean
  gamesInRound: number | null
  open: boolean
  onToggle: () => void
  /** botões de comprar, lance e (admin) editar, mostrados no painel */
  actions: ReactNode
  note?: string
}

export default function PlayerCard({ player, stat, next, delta, owner, mine, gamesInRound, open, onToggle, actions, note }: Props) {
  const [first, last] = splitName(player.name)
  const injury = useInjuries((s) => s.byPlayer.get(player.id))
  const style = { '--tc': teamColor(player.nba_team) } as CSSProperties
  return (
    <article role="listitem" className={`pcard ${open ? 'is-open' : ''} ${player.active ? '' : 'is-off'}`} style={style}>
      <button
        type="button"
        className="pcard-face"
        aria-expanded={open}
        aria-label={`${player.name}: ver detalhes`}
        onClick={onToggle}
      >
        <span className="deck-bg" />
        <span className="deck-photo">
          <Photo player={player} />
        </span>
        <span className="deck-slot pcard-pos">{posLabel(player)}</span>
        <InjuryBadge injury={injury} className="deck-inj" />
        <span className="deck-avg">
          <b>{stat?.avg == null ? '–' : dec(stat.avg)}</b>
          <i>FANTASY/JOGO</i>
        </span>
        <span className="pcard-info">
          <span className="pcard-first">{first}</span>
          <span className="pcard-last">{last}</span>
          <span className="pcard-price">
            <b>{hoops(player.price)}</b>
            <Delta value={delta} />
          </span>
          <span className="pcard-next">
            {next ? (
              <>
                <TeamLogo abbr={next.opp} size={18} />
                <span>
                  <b>{next.home ? 'vs' : '@'} {next.opp}</b> · {when(next.date)}
                </span>
              </>
            ) : (
              <span>Sem jogo no calendário</span>
            )}
          </span>
          <span className={`pcard-own ${owner ? (mine ? 'is-me' : '') : 'is-free'}`}>
            {!player.active ? 'Inativo' : owner ? `Dono: ${owner}` : 'Livre'}
          </span>
        </span>
      </button>

      <div className="pcard-pop" role="dialog" aria-label={`Detalhes de ${player.name}`}>
        <div className="pcard-pop-head">
          <div>
            <h4>{player.name}</h4>
            <p>
              {player.nba_team} · {positionsOf(player).join('/')}
              {gamesInRound != null && ` · ${gamesInRound} ${gamesInRound === 1 ? 'jogo' : 'jogos'} na rodada`}
            </p>
          </div>
          <button type="button" className="pcard-close" aria-label="Fechar" onClick={onToggle}>
            ×
          </button>
        </div>

        <div className="pcard-stats">
          <div><b>{dec(stat?.pts)}</b><span>PTS</span></div>
          <div><b>{dec(stat?.reb)}</b><span>REB</span></div>
          <div><b>{dec(stat?.ast)}</b><span>AST</span></div>
          <div><b>{dec(stat?.avg)}</b><span>FANT</span></div>
        </div>
        <p className="pcard-hint">{stat?.games ? `Médias em ${stat.games} ${stat.games === 1 ? 'jogo' : 'jogos'} no app` : 'Ainda sem jogos no app'}</p>

        {stat?.shots && (
          <>
            <div className="pcard-stats">
              <div><b>{dec(stat.shots.mpg, 0)}</b><span>MIN</span></div>
              <div><b>{pctTxt(stat.shots.fg)}</b><span>QUADRA</span></div>
              <div><b>{pctTxt(stat.shots.fg3)}</b><span>3 PTS</span></div>
              <div>
                <b>{stat.shots.startsOf ? `${stat.shots.starts}/${stat.shots.startsOf}` : '–'}</b>
                <span>TITULAR</span>
              </div>
            </div>
            <p className="pcard-hint">
              Últimos {stat.shots.games} {stat.shots.games === 1 ? 'jogo' : 'jogos'} com minutos e arremessos
            </p>
          </>
        )}

        <div className="pcard-last3">
          <p>Últimos jogos</p>
          {stat && stat.last.length > 0 ? (
            stat.last.map((l) => (
              <div key={l.date}>
                <span>{short(l.date)}</span>
                <b>{dec(l.fantasy)}</b>
              </div>
            ))
          ) : (
            <div><span>Nenhum jogo recente</span></div>
          )}
        </div>

        <div className="pcard-rows">
          <div>
            <span>Próximo jogo</span>
            <b>{next ? `${next.home ? 'vs' : '@'} ${next.opp} · ${when(next.date)}${next.tipoff ? ` ${next.tipoff.slice(0, 5)}` : ''}` : '—'}</b>
          </div>
          <div>
            <span>Preço</span>
            <b>{hoops(player.price)}</b>
          </div>
          <div>
            <span>Dono</span>
            <b>{owner ?? 'Livre'}</b>
          </div>
        </div>

        <div className="pcard-actions">
          {actions}
          <Link to={`/jogadores/${player.id}`} className="btn-ghost btn-sm">
            Ver página
          </Link>
        </div>
        {note && <p className="pcard-hint">{note}</p>}
      </div>
    </article>
  )
}
