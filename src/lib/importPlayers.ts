import { canonTeam, teamInfo } from '@/lib/teams'
import type { Position } from '@/types'
import { parseNbaId } from '@/lib/photos'

export const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C']
export const MIN_PRICE = 3000
export const MAX_PRICE = 12000

export interface PlayerInput {
  name: string
  nba_team: string
  position: Position
  position2?: Position | null
  price: number
  nba_id?: number | null
}

export interface ParseResult {
  rows: PlayerInput[]
  errors: string[]
}

const strip = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const KEYS: Record<string, string> = {
  nome: 'name', name: 'name',
  time: 'nba_team', team: 'nba_team', nba_team: 'nba_team',
  posicao: 'position', position: 'position',
  posicao2: 'position2', position2: 'position2', posicao_2: 'position2', segunda_posicao: 'position2',
  preco: 'price', price: 'price', salario: 'price',
  nba_id: 'nba_id', id_nba: 'nba_id', idnba: 'nba_id', foto: 'nba_id',
}

export function validateInput(raw: Record<string, unknown>): PlayerInput | string {
  const name = String(raw.name ?? '').trim()
  const nba_team = canonTeam(String(raw.nba_team ?? ''))
  const position = String(raw.position ?? '').trim().toUpperCase() as Position
  const price = Number(raw.price)
  const position2 = String(raw.position2 ?? '').trim().toUpperCase() as Position | ''

  if (!name) return 'Informe o nome do jogador.'
  if (!/^[A-Z]{2,4}$/.test(nba_team)) return `Time inválido (${nba_team || 'vazio'}). Use a sigla, como LAL.`
  if (!teamInfo(nba_team)) return `Time desconhecido (${nba_team}). Use a sigla de um time da NBA, como LAL.`
  if (!POSITIONS.includes(position)) return `Posição inválida (${position || 'vazia'}). Use PG, SG, SF, PF ou C.`
  if (position2 && !POSITIONS.includes(position2)) return `Segunda posição inválida (${position2}). Use PG, SG, SF, PF ou C.`
  if (position2 && position2 === position) return 'A segunda posição precisa ser diferente da primeira.'
  if (!Number.isInteger(price) || price < MIN_PRICE || price > MAX_PRICE || price % 100 !== 0) {
    return `Preço inválido. Use múltiplos de 100 entre ${MIN_PRICE} e ${MAX_PRICE} Hoops.`
  }
  // Só mexe na 2ª posição se a coluna veio no arquivo (senão uma reimportação apagaria as já cadastradas)
  const p2 = raw.position2 === undefined ? {} : { position2: position2 || null }
  const rawId = String(raw.nba_id ?? '').trim()
  if (rawId) {
    const nba_id = parseNbaId(rawId)
    if (!nba_id) return 'ID da NBA inválido. Use o número do link nba.com/player/ID/nome.'
    return { name, nba_team, position, ...p2, price, nba_id }
  }
  return { name, nba_team, position, ...p2, price }
}

function normalizeKeys(obj: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    const key = KEYS[strip(k)]
    if (key) out[key] = v
  }
  return out
}

export function parseImport(text: string): ParseResult {
  const trimmed = text.trim()
  const rows: PlayerInput[] = []
  const errors: string[] = []
  if (!trimmed) return { rows, errors: ['Cole os dados ou escolha um arquivo.'] }

  let records: Record<string, unknown>[] = []

  if (trimmed.startsWith('[')) {
    try {
      const data: unknown = JSON.parse(trimmed)
      if (!Array.isArray(data)) throw new Error('not array')
      records = data as Record<string, unknown>[]
    } catch {
      return { rows, errors: ['JSON inválido. Confira vírgulas e aspas.'] }
    }
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim())
    const sep = lines[0].includes(';') ? ';' : ','
    const header = lines[0].split(sep).map((h) => KEYS[strip(h)] ?? '')
    const needed = ['name', 'nba_team', 'position', 'price']
    if (!needed.every((k) => header.includes(k))) {
      return { rows, errors: ['Cabeçalho inválido. A primeira linha deve ser: nome,time,posicao,preco'] }
    }
    records = lines.slice(1).map((line) => {
      const cells = line.split(sep)
      const rec: Record<string, unknown> = {}
      header.forEach((key, i) => {
        if (key) rec[key] = cells[i]
      })
      return rec
    })
  }

  const seen = new Set<string>()
  records.forEach((rec, i) => {
    const result = validateInput(normalizeKeys(rec))
    if (typeof result === 'string') {
      errors.push(`Item ${i + 1}: ${result}`)
      return
    }
    const id = `${strip(result.name)}|${result.nba_team}`
    if (seen.has(id)) {
      errors.push(`Item ${i + 1}: ${result.name} aparece repetido.`)
      return
    }
    seen.add(id)
    rows.push(result)
  })

  return { rows, errors }
}
