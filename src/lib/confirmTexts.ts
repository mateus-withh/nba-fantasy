import { feeOf } from '@/lib/economy'
import type { Economy } from '@/lib/economy'
import { hoops } from '@/lib/money'
import { SLOT_LABEL, posLabel } from '@/lib/slots'
import type { ConfirmRequest } from '@/components/ConfirmDialog'
import type { Player, SlotKey } from '@/types'

const pct = (n: number) => `${n.toLocaleString('pt-BR')}%`
const who = (p: Player) => `${p.name} (${p.nba_team}, ${posLabel(p)})`

export function buyConfirm(p: Player, slot: SlotKey, cash: number, eco: Economy, free: boolean): ConfirmRequest {
  const fee = free ? 0 : feeOf(p.price, eco)
  const total = p.price + fee
  return {
    title: `Comprar ${p.name}?`,
    rows: [
      ['Jogador', who(p)],
      ['Vaga', SLOT_LABEL[slot]],
      ['Preço do jogador', hoops(p.price)],
      [free ? 'Taxa de compra' : `Taxa de compra (${pct(eco.buy_fee_pct)})`, free ? 'Isenta' : hoops(fee), free ? 'up' : undefined],
      ['Sai do seu caixa', hoops(total), 'strong'],
      ['Caixa depois', hoops(cash - total)],
    ],
    notes: [
      'Você leva os pontos só dos jogos que começarem depois da compra.',
      free
        ? 'Você vendeu esse jogador há menos de 24 horas, então a recompra não paga taxa.'
        : `A taxa de ${pct(eco.buy_fee_pct)} sai do jogo e não volta. Se você vender depois, recebe o preço do jogador, sem taxa na venda.`,
      ...(free ? [] : ['Se você vender esse jogador e comprá-lo de volta em até 24 horas, a recompra não paga taxa.']),
    ],
    confirmLabel: 'Comprar',
  }
}

export function sellConfirm(p: Player, slot: SlotKey, cash: number): ConfirmRequest {
  return {
    title: `Vender ${p.name}?`,
    rows: [
      ['Jogador', who(p)],
      ['Vaga', SLOT_LABEL[slot]],
      ['Você recebe', hoops(p.price), 'up'],
      ['Caixa depois', hoops(cash + p.price), 'strong'],
    ],
    notes: [
      'Não há taxa na venda: você recebe o preço atual do jogador.',
      'Os pontos dos jogos que começarem depois da venda deixam de contar para você.',
      'Se foi sem querer, você pode comprá-lo de volta sem taxa em até 24 horas, pelo preço do momento, se ninguém pegar antes.',
    ],
    confirmLabel: 'Vender',
  }
}

export function bidConfirm(p: Player, slot: SlotKey, amount: number, cash: number, eco: Economy, ownerName: string): ConfirmRequest {
  const fee = feeOf(amount, eco)
  return {
    title: `Dar lance por ${p.name}?`,
    rows: [
      ['Jogador', who(p)],
      ['Dono atual', ownerName],
      ['Vaga que recebe', SLOT_LABEL[slot]],
      ['Seu lance', hoops(amount)],
      [`Taxa de compra (${pct(eco.buy_fee_pct)})`, hoops(fee)],
      ['Fica reservado no caixa', hoops(amount + fee), 'strong'],
      ['Caixa livre depois', hoops(cash - amount - fee)],
    ],
    notes: [
      'O valor do lance e a taxa ficam reservados até o dono responder.',
      'Se o dono recusar, ou você cancelar, tudo volta para o seu caixa, inclusive a taxa.',
      `Se o dono aceitar, ele recebe os ${hoops(amount)} do lance e a taxa sai do jogo.`,
      'Você leva os pontos só dos jogos que começarem depois que o lance for aceito.',
    ],
    confirmLabel: 'Dar lance',
  }
}

export function acceptConfirm(p: Player | undefined, bidder: string, amount: number, cash: number): ConfirmRequest {
  return {
    title: `Aceitar o lance de ${bidder}?`,
    rows: [
      ['Jogador', p ? who(p) : 'jogador'],
      ['Comprador', bidder],
      ['Você recebe', hoops(amount), 'up'],
      ['Caixa depois', hoops(cash + amount), 'strong'],
    ],
    notes: [
      `${p?.name ?? 'O jogador'} sai do seu elenco na hora e a vaga fica livre.`,
      'Os pontos dos jogos que começarem depois deixam de contar para você.',
      'Não dá para desfazer. A taxa de compra é paga só por quem comprou, você recebe o valor inteiro do lance.',
    ],
    confirmLabel: 'Aceitar lance',
  }
}
