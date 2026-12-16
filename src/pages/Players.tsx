import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LayoutGrid, Lock, Search, Table2 } from 'lucide-react'
import Shell from '@/components/Shell'
import PlayerForm from '@/components/PlayerForm'
import ImportPanel from '@/components/ImportPanel'
import TransferImport from '@/components/TransferImport'
import { posLabel, positionsOf } from '@/lib/slots'
import PhotoIdsPanel from '@/components/PhotoIdsPanel'
import BidForm from '@/components/BidForm'
import Delta from '@/components/Delta'
import TeamLogo from '@/components/TeamLogo'
import PlayerPhoto from '@/components/PlayerPhoto'
import PlayerCard from '@/components/PlayerCard'
import type { NextGame } from '@/components/PlayerCard'
import { teamInfo } from '@/lib/teams'
import { currentRound, gamesPerTeam, playsIn, todayISO } from '@/lib/schedule'
import { useGames } from '@/store/games'
import { useMarketFilters } from '@/store/marketFilters'
import { useMarketStats } from '@/store/marketStats'
import { useAuth } from '@/store/auth'
import { usePlayers } from '@/store/players'
import { useRoster } from '@/store/roster'
import { useBids } from '@/store/bids'
import { useRounds } from '@/store/rounds'
import { useMarket } from '@/store/games'
import { marketText } from '@/lib/market'
import { lastDeltas, usePrices } from '@/store/prices'
import { feeOf } from '@/lib/economy'
import { buyConfirm } from '@/lib/confirmTexts'
import { useConfirm } from '@/components/ConfirmDialog'
import { useRebuyFree } from '@/store/history'
import { POSITIONS } from '@/lib/importPlayers'
import { hoops } from '@/lib/money'
import type { Player, SlotKey } from '@/types'

export default function Players() {
  const isAdmin = useAuth((s) => s.profile?.role === 'admin')
  const me = useAuth((s) => s.session?.user.id)
  const { players, loading, error, load, setActive } = usePlayers()
  const { profiles, wallets, slots, load: loadRoster, buy } = useRoster()
  const bids = useBids((s) => s.bids)
  const market = useMarket()
  const marketOpen = market.open
  const rounds = useRounds((s) => s.rounds)
  const games = useGames((s) => s.games)
  const gamesByTeam = gamesPerTeam(games, currentRound(rounds))
  const deltas = lastDeltas(usePrices((s) => s.changes))
  const [bidding, setBidding] = useState<Player | null>(null)
  const {
    pos, setPos, q, setQ, team, setTeam, onlyFree, setOnlyFree,
    canAfford, setCanAfford, minPrice, setMinPrice, maxPrice, setMaxPrice, sort, setSort,
    page, setPage, view, setView,
  } = useMarketFilters()
  const mstats = useMarketStats((s) => s.byPlayer)
  const loadStats = useMarketStats((s) => s.load)
  const [openId, setOpenId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Player | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    void load()
    void loadRoster()
    void loadStats()
  }, [load, loadRoster, loadStats])

  // Clicar fora ou apertar Esc fecha o painel da cartinha
  useEffect(() => {
    if (!openId) return
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.pcard.is-open')) setOpenId(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openId])

  const active = players.filter((p) => p.active)
  const ownerOf = new Map(slots.map((s) => [s.player_id, s.user_id]))
  const teams = [...new Set(active.map((p) => p.nba_team))].sort()
  const pool = active.filter((p) => !team || p.nba_team === team)
  const teamPlayers = active.filter((p) => p.nba_team === team)
  const teamFree = teamPlayers.filter((p) => !ownerOf.has(p.id)).length
  const cashNow = wallets.find((w) => w.user_id === me)?.cash ?? 0
  const sorters: Record<string, (a: Player, b: Player) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, 'pt-BR'),
    avg: (a, b) => (mstats.get(b.id)?.avg ?? -1) - (mstats.get(a.id)?.avg ?? -1) || a.name.localeCompare(b.name, 'pt-BR'),
    priceAsc: (a, b) => a.price - b.price,
    priceDesc: (a, b) => b.price - a.price,
    rise: (a, b) => (deltas.get(b.id) ?? 0) - (deltas.get(a.id) ?? 0),
    fall: (a, b) => (deltas.get(a.id) ?? 0) - (deltas.get(b.id) ?? 0),
  }
  const visible = players
    .filter(
      (p) =>
        (pos === 'ALL' || positionsOf(p).includes(pos)) &&
        (!team || p.nba_team === team) &&
        (!onlyFree || (p.active && !ownerOf.has(p.id))) &&
        (!canAfford || p.price <= cashNow) &&
        (minPrice === '' || p.price >= Number(minPrice)) &&
        (maxPrice === '' || p.price <= Number(maxPrice)) &&
        p.name.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort(sorters[sort])
  const filtering =
    pos !== 'ALL' || team !== '' || !onlyFree || canAfford || minPrice !== '' || maxPrice !== '' || q !== '' || sort !== 'avg'

  // Nas cartinhas, jogador inativo só aparece para o admin; a tabela continua mostrando todos
  const cards = view === 'cards'
  const list = cards ? visible.filter((p) => p.active || isAdmin) : visible
  const PER = 12
  const pages = Math.max(1, Math.ceil(list.length / PER))
  const cur = Math.min(page, pages)
  const pageList = cards ? list.slice((cur - 1) * PER, cur * PER) : list
  const today = todayISO()
  const nextOf = (p: Player): NextGame | null => {
    const g = games.filter((x) => x.game_date >= today && playsIn(x, p.nba_team)).sort((a, b) => a.game_date.localeCompare(b.game_date))[0]
    return g ? { opp: g.home === p.nba_team ? g.away : g.home, home: g.home === p.nba_team, date: g.game_date, tipoff: g.tipoff } : null
  }

  function clearFilters() {
    setPos('ALL')
    setTeam('')
    setCanAfford(false)
    setMinPrice('')
    setMaxPrice('')
    setQ('')
    setSort('avg')
    setOnlyFree(true)
  }
  const mySlots = new Set<SlotKey>([
    ...slots.filter((s) => s.user_id === me).map((s) => s.slot),
    ...bids.filter((b) => b.bidder_id === me && b.status === 'open').map((b) => b.slot),
  ])
  const openBidOn = new Set(bids.filter((b) => b.status === 'open').map((b) => b.player_id))
  const eco = useGames((s) => s.eco)
  const [ask, dialog] = useConfirm()
  const rebuy = useRebuyFree(me)
  const cost = (p: Player) => p.price + (rebuy(p.id) ? 0 : feeOf(p.price, eco))
  const myCash = wallets.find((w) => w.user_id === me)?.cash ?? 0
  const ownerName = (id: string) =>
    id === me ? 'Você' : (profiles.find((p) => p.id === id)?.display_name ?? '—')

  async function purchase(p: Player, slot: SlotKey) {
    if (!(await ask(buyConfirm(p, slot, myCash, eco, rebuy(p.id))))) return
    setActionError(await buy(p.id, slot))
  }

  const renderActions = (p: Player, owner: string | undefined, cls = 'flex items-center justify-end gap-2 whitespace-nowrap') => (
    <div className={cls}>
                        {!owner && p.active && (
                          <>
                            {positionsOf(p).map((ps) => (
                              <button
                                key={ps}
                                className="btn btn-sm"
                                disabled={!marketOpen || mySlots.has(ps) || myCash < cost(p)}
                                onClick={() => void purchase(p, ps)}
                              >
                                {p.position2 ? `Comprar ${ps}` : 'Comprar'}
                              </button>
                            ))}
                            <button
                              className="btn-ghost btn-sm"
                              disabled={!marketOpen || mySlots.has('SIXTH') || myCash < cost(p)}
                              onClick={() => void purchase(p, 'SIXTH')}
                            >
                              6º homem
                            </button>
                          </>
                        )}
                        {owner && owner !== me && p.active &&
                          (openBidOn.has(p.id) ? (
                            <span className="text-xs text-muted">Lance aberto</span>
                          ) : (
                            <button className="btn-ghost btn-sm" disabled={!marketOpen} onClick={() => openBid(p)}>
                              Dar lance
                            </button>
                          ))}
                        {isAdmin && (
                          <>
                            <button
                              className="link text-xs"
                              onClick={() => {
                                setEditing(p)
                                window.scrollTo({ top: 0, behavior: 'smooth' })
                              }}
                            >
                              Editar
                            </button>
                            <button className="link text-xs" onClick={() => void toggle(p)}>
                              {p.active ? 'Desativar' : 'Ativar'}
                            </button>
                          </>
                        )}
                      </div>
  )

  function openBid(p: Player) {
    setOpenId(null)
    setBidding(p)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function toggle(p: Player) {
    setActionError(await setActive(p.id, !p.active))
  }

  return (
    <Shell>
      <main className={`mx-auto px-5 py-8 ${cards ? 'max-w-7xl' : 'max-w-5xl'}`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-4xl">Jogadores</h1>
            <p className="mt-1 text-sm text-muted">{active.length} ativos no mercado</p>
          </div>
          <div className="flex gap-1" role="group" aria-label="Modo de exibição">
            <button className="chip inline-flex items-center gap-1.5" aria-pressed={cards} onClick={() => setView('cards')}>
              <LayoutGrid size={14} aria-hidden /> Cartinhas
            </button>
            <button className="chip inline-flex items-center gap-1.5" aria-pressed={!cards} onClick={() => setView('table')}>
              <Table2 size={14} aria-hidden /> Tabela
            </button>
          </div>
        </div>

        {!marketOpen && (
          <div role="status" className="card mt-4 flex items-center gap-3 border-down/40 px-4 py-3 text-sm">
            <Lock size={16} className="shrink-0 text-down" aria-hidden />
            {marketText(market)}. Compras, vendas e aceite de lances ficam travados enquanto os jogos do dia acontecem.
          </div>
        )}

        {isAdmin && (
          <details className="card mt-6 p-4" open={editing ? true : undefined}>
            <summary className="font-semibold">Ferramentas do admin</summary>
            <div className="mt-4 space-y-5">
              <div>
                <h2 className="mb-3 text-sm font-semibold text-muted">
                  {editing ? `Editando ${editing.name}` : 'Novo jogador'}
                </h2>
                <PlayerForm editing={editing} onDone={() => setEditing(null)} />
              </div>
              <details className="border-t border-line pt-4">
                <summary className="font-semibold">Importar em lote</summary>
                <ImportPanel />
              </details>
              <details className="border-t border-line pt-4">
                <summary className="font-semibold">Transferências e trades por CSV</summary>
                <TransferImport />
              </details>
              <details className="border-t border-line pt-4">
                <summary className="font-semibold">Fotos dos jogadores</summary>
                <PhotoIdsPanel />
              </details>
            </div>
          </details>
        )}

        {bidding && <BidForm key={bidding.id} player={bidding} onDone={() => setBidding(null)} />}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button className="chip" aria-pressed={pos === 'ALL'} onClick={() => setPos('ALL')}>
            Todos ({pool.length})
          </button>
          {POSITIONS.map((p) => (
            <button key={p} className="chip" aria-pressed={pos === p} onClick={() => setPos(p)}>
              {p} ({pool.filter((x) => positionsOf(x).includes(p)).length})
            </button>
          ))}
          <button className="chip" aria-pressed={onlyFree} onClick={() => setOnlyFree(!onlyFree)}>
            Só livres
          </button>
          <select
            aria-label="Filtrar por time"
            className="input w-auto"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
          >
            <option value="">Todos os times</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {teamInfo(t) ? `${teamInfo(t)?.name} (${t})` : t}
              </option>
            ))}
          </select>
          <label className="relative ml-auto">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              aria-label="Buscar jogador"
              placeholder="Buscar por nome"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input w-56 pl-9"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select aria-label="Ordenar por" className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="avg">Ordenar: média fantasy</option>
            <option value="name">Ordenar: nome</option>
            <option value="priceAsc">Ordenar: menor preço</option>
            <option value="priceDesc">Ordenar: maior preço</option>
            <option value="rise">Ordenar: maior valorização</option>
            <option value="fall">Ordenar: maior queda</option>
          </select>
          <input
            type="number"
            min={0}
            step={100}
            aria-label="Preço mínimo em Hoops"
            placeholder="Preço mín."
            className="input w-32"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
          <input
            type="number"
            min={0}
            step={100}
            aria-label="Preço máximo em Hoops"
            placeholder="Preço máx."
            className="input w-32"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
          <button className="chip" aria-pressed={canAfford} onClick={() => setCanAfford(!canAfford)}>
            Posso pagar
          </button>
          {filtering && (
            <button className="link text-sm" onClick={clearFilters}>
              Limpar filtros
            </button>
          )}
          <span className="ml-auto text-sm text-muted">
            {list.length} jogadores{cards && pages > 1 ? ` · página ${cur} de ${pages}` : ''}
          </span>
        </div>

        {(error || actionError) && (
          <p role="alert" className="mt-4 text-sm font-medium">
            {error ?? actionError}
          </p>
        )}

        {cards ? (
          <div className="mt-4 space-y-4">
            {team && (
              <aside className="card flex items-center gap-4 p-4">
                <TeamLogo key={team} abbr={team} size={56} />
                <div>
                  <p className="font-display text-2xl leading-none">{team}</p>
                  <p className="text-sm text-muted">{teamInfo(team)?.name ?? 'Time'}</p>
                </div>
                <p className="ml-auto text-sm">
                  {teamPlayers.length} jogadores, <span className="text-up">{teamFree} livres</span>
                </p>
              </aside>
            )}
            {!loading && list.length === 0 ? (
              <p className="card p-6 text-sm text-muted">
                {players.length === 0 ? 'Nenhum jogador cadastrado ainda.' : 'Nenhum jogador com esse filtro.'}
              </p>
            ) : (
              <div className="pcard-grid" role="list">
                {pageList.map((p) => {
                  const owner = ownerOf.get(p.id)
                  const noCash = !owner && p.active && myCash < cost(p)
                  return (
                    <PlayerCard
                        key={p.id}
                        player={p}
                        stat={mstats.get(p.id)}
                        next={nextOf(p)}
                        delta={deltas.get(p.id)}
                        owner={owner ? ownerName(owner) : null}
                        mine={owner === me}
                        gamesInRound={games.length > 0 && gamesByTeam.size > 0 ? (gamesByTeam.get(p.nba_team) ?? 0) : null}
                        open={openId === p.id}
                        onToggle={() => setOpenId(openId === p.id ? null : p.id)}
                        actions={renderActions(p, owner, 'contents')}
                        note={noCash ? 'Sem caixa suficiente para comprar agora.' : undefined}
                    />
                  )
                })}
              </div>
            )}
            {pages > 1 && (
              <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Páginas">
                <button className="chip" disabled={cur === 1} onClick={() => setPage(cur - 1)} aria-label="Página anterior">
                  ‹
                </button>
                {Array.from({ length: pages }, (_, i) => i + 1)
                  .filter((n) => n === 1 || n === pages || Math.abs(n - cur) <= 2)
                  .map((n, i, arr) => (
                    <span key={n} className="contents">
                      {i > 0 && n - arr[i - 1] > 1 && <span className="px-1 text-muted">…</span>}
                      <button
                        className="chip"
                        aria-pressed={n === cur}
                        aria-label={`Página ${n}`}
                        onClick={() => {
                          setPage(n)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                      >
                        {n}
                      </button>
                    </span>
                  ))}
                <button className="chip" disabled={cur === pages} onClick={() => setPage(cur + 1)} aria-label="Próxima página">
                  ›
                </button>
              </nav>
            )}
          </div>
        ) : (
        <div className={`mt-4 grid gap-4 ${team ? 'md:grid-cols-[15rem_1fr]' : ''}`}>
          {team && (
            <aside className="card flex items-center gap-4 p-5 md:sticky md:top-20 md:flex-col md:items-start md:self-start">
              <TeamLogo key={team} abbr={team} size={96} />
              <div>
                <p className="font-display text-3xl">{team}</p>
                <p className="text-sm text-muted">{teamInfo(team)?.name ?? 'Time'}</p>
                <p className="mt-3 text-sm">
                  {teamPlayers.length} jogadores, <span className="text-up">{teamFree} livres</span>
                </p>
              </div>
            </aside>
          )}
          <div className="card overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="px-4 py-3">Jogador</th>
                <th className="px-4 py-3">Pos.</th>
                <th className="px-4 py-3 text-right">Preço</th>
                <th className="px-4 py-3 text-right">Var.</th>
                <th className="px-4 py-3">Dono</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const owner = ownerOf.get(p.id)
                return (
                  <tr
                    key={p.id}
                    className={`border-b border-line last:border-0 hover:bg-raised/60 ${p.active ? '' : 'opacity-50'}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <PlayerPhoto key={p.id} name={p.name} nbaId={p.nba_id} size={36} />
                        <div>
                          <div className="font-medium">
                            <Link to={`/jogadores/${p.id}`} className="hover:underline">
                              {p.name}
                            </Link>
                            {!p.active && <span className="ml-2 text-xs text-muted">inativo</span>}
                          </div>
                          <div className="text-xs text-muted">
                            {p.nba_team}
                            {games.length > 0 && gamesByTeam.size > 0 && (
                              <span>
                                {' · '}
                                {gamesByTeam.get(p.nba_team) ?? 0} {(gamesByTeam.get(p.nba_team) ?? 0) === 1 ? 'jogo' : 'jogos'} na rodada
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="num rounded-sm bg-raised px-2 py-0.5 text-xs">{posLabel(p)}</span>
                    </td>
                    <td className="num px-4 py-3 text-right">{hoops(p.price)}</td>
                    <td className="num px-4 py-3 text-right text-xs">
                      <Delta value={deltas.get(p.id)} />
                    </td>
                    <td className="px-4 py-3">
                      {owner ? (
                        <span className={owner === me ? 'font-medium text-accent' : ''}>{ownerName(owner)}</span>
                      ) : (
                        <span className="text-muted">Livre</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {renderActions(p, owner)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!loading && visible.length === 0 && (
            <p className="p-6 text-sm text-muted">
              {players.length === 0
                ? isAdmin
                  ? 'Nenhum jogador cadastrado. Use as ferramentas do admin acima ou a importação em lote.'
                  : 'Nenhum jogador cadastrado ainda.'
                : 'Nenhum jogador com esse filtro.'}
            </p>
          )}
          </div>
        </div>
        )}
      </main>
      {dialog}
    </Shell>
  )
}
