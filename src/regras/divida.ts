import { PRODUTOS } from './loja';
import { restante, type Partida } from './partida';
import type { Acontecimento } from './relogio';

/** A multa entra quando esta semana termina com dívida. */
export const SEMANA_MULTA = 12;
/** A falência vem quando esta semana termina com dívida. */
export const SEMANA_FALENCIA = 15;
export const MULTA_PERCENTUAL = 5;

/** Multa sobre o que falta pagar, arredondada para cima em centavos. */
export const multaSobre = (centavos: number): number => Math.ceil((centavos * MULTA_PERCENTUAL) / 100);

export type RecusaPagamento =
  | 'falida'
  | 'quitada'
  /** Zero, negativo ou que não é um número inteiro de centavos. */
  | 'valor-invalido'
  | 'acima-do-saldo'
  | 'acima-do-restante'
  /** Sem computador, sobraria menos do que o preço de um, e não haveria como ganhar mais. */
  | 'reserva-do-computador';

/**
 * O que precisa sobrar depois de pagar. Uma compra ainda sem lugar conta pelo
 * que devolve: o jogador a coloca e tem o computador, ou desiste e tem o dinheiro.
 */
function reserva({ objetos, compraPendente }: Partida): number {
  if (objetos.some((o) => o.tipo === 'kit-basico')) return 0;
  return Math.max(0, PRODUTOS['kit-basico'].preco - (compraPendente?.preco ?? 0));
}

/** O maior pagamento aceito agora. Zero se nenhum for. */
export function maximoParaPagar(partida: Partida): number {
  if (partida.falida) return 0;
  return Math.max(0, Math.min(restante(partida.divida), partida.dinheiro - reserva(partida)));
}

/** Por que o pagamento não pode ser feito agora, ou nulo se pode. */
export function recusaDoPagamento(partida: Partida, centavos: number): RecusaPagamento | null {
  const { dinheiro } = partida;
  const falta = restante(partida.divida);
  if (partida.falida) return 'falida';
  if (falta === 0) return 'quitada';
  if (!Number.isSafeInteger(centavos) || centavos <= 0) return 'valor-invalido';
  // Acima dos dois, vale o menor, para a correção seguinte do jogador já servir.
  if (centavos > Math.min(dinheiro, falta)) return dinheiro < falta ? 'acima-do-saldo' : 'acima-do-restante';
  if (centavos > maximoParaPagar(partida)) return 'reserva-do-computador';
  return null;
}

export interface Pagamento {
  recusa: RecusaPagamento | null;
  acontecimentos: Acontecimento[];
}

/** Paga parte da dívida, ou toda, com `restante(divida)`. Se recusar, nada muda. */
export function pagar(partida: Partida, centavos: number): Pagamento {
  const recusa = recusaDoPagamento(partida, centavos);
  if (recusa) return { recusa, acontecimentos: [] };
  partida.dinheiro -= centavos;
  partida.divida.pago += centavos;
  return { recusa: null, acontecimentos: restante(partida.divida) === 0 ? [{ tipo: 'quitacao' }] : [] };
}

/** O que a dívida causa no fim de uma semana. Quitada, nada. */
export function vencerSemana(partida: Partida, terminada: number): Acontecimento[] {
  const { divida } = partida;
  const falta = restante(divida);
  if (falta === 0) return [];
  switch (terminada) {
    case SEMANA_MULTA - 1:
      return [{ tipo: 'aviso-multa', multa: multaSobre(falta), restante: falta }];
    case SEMANA_MULTA: {
      divida.multa = multaSobre(falta);
      divida.total += divida.multa;
      return [{ tipo: 'multa', multa: divida.multa, restante: restante(divida) }];
    }
    case SEMANA_FALENCIA - 1:
      return [{ tipo: 'aviso-falencia', restante: falta }];
    case SEMANA_FALENCIA:
      partida.falida = true;
      return [{ tipo: 'falencia', restante: falta }];
    default:
      return [];
  }
}
