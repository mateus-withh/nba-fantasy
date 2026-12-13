import type { Position, SlotKey } from '@/types'

export const SLOTS: SlotKey[] = ['PG', 'SG', 'SF', 'PF', 'C', 'SIXTH']

export const SLOT_LABEL: Record<SlotKey, string> = {
  PG: 'Armador',
  SG: 'Ala-armador',
  SF: 'Ala',
  PF: 'Ala-pivô',
  C: 'Pivô',
  SIXTH: 'Sexto homem',
}

/** Posições que o jogador pode ocupar (a principal e, se tiver, a segunda, como no 2K) */
export const positionsOf = (p: { position: Position; position2?: Position | null }): Position[] =>
  p.position2 ? [p.position, p.position2] : [p.position]

export const posLabel = (p: { position: Position; position2?: Position | null }) => positionsOf(p).join('/')

export const canPlay = (p: { position: Position; position2?: Position | null }, slot: SlotKey) =>
  slot === 'SIXTH' || positionsOf(p).includes(slot as Position)
