import type { SlotKey } from '@/types'

export const SLOTS: SlotKey[] = ['PG', 'SG', 'SF', 'PF', 'C', 'SIXTH']

export const SLOT_LABEL: Record<SlotKey, string> = {
  PG: 'Armador',
  SG: 'Ala-armador',
  SF: 'Ala',
  PF: 'Ala-pivô',
  C: 'Pivô',
  SIXTH: 'Sexto homem',
}
