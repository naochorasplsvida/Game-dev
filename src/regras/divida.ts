import { PRODUTOS } from './loja';
import { restante, type Partida } from './partida';
import { semanaAtual, type Acontecimento } from './relogio';

/** A multa entra quando esta semana termina com dívida. */
export const SEMANA_MULTA = 12;
/** A falência vem quando esta semana termina com dívida. */
export const SEMANA_FALENCIA = 15;
export const MULTA_PERCENTUAL = 5;

/** Multa sobre o que falta pagar, arredondada para cima em centavos. */
export const multaSobre = (centavos: number): number => Math.ceil((centavos * MULTA_PERCENTUAL) / 100);

export type RecusaPagamento =
  | 'falida'
  /** O último prazo venceu: só `pagarNaUltimaChance` ainda paga. */
  | 'ultima-chance'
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
 * Na última semana, quem tem como quitar não guarda nada: a falência seria pior.
 */
function reserva(partida: Partida): number {
  const { objetos, compraPendente, dinheiro, divida } = partida;
  if (semanaAtual(partida) >= SEMANA_FALENCIA && dinheiro >= restante(divida)) return 0;
  if (objetos.some((o) => o.tipo === 'kit-basico')) return 0;
  return Math.max(0, PRODUTOS['kit-basico'].preco - (compraPendente?.preco ?? 0));
}

/** O maior pagamento aceito agora. Zero se nenhum for. */
export function maximoParaPagar(partida: Partida): number {
  if (partida.falida || partida.ultimaChance) return 0;
  return Math.max(0, Math.min(restante(partida.divida), partida.dinheiro - reserva(partida)));
}

/** Por que o pagamento não pode ser feito agora, ou nulo se pode. */
export function recusaDoPagamento(partida: Partida, centavos: number): RecusaPagamento | null {
  const { dinheiro } = partida;
  const falta = restante(partida.divida);
  if (partida.falida) return 'falida';
  if (partida.ultimaChance) return 'ultima-chance';
  if (falta === 0) return 'quitada';
  if (!Number.isSafeInteger(centavos) || centavos <= 0) return 'valor-invalido';
  // Acima dos dois, vale o menor, para a correção seguinte do jogador já servir.
  if (centavos > Math.min(dinheiro, falta)) return dinheiro < falta ? 'acima-do-saldo' : 'acima-do-restante';
  if (centavos > maximoParaPagar(partida)) return 'reserva-do-computador';
  return null;
}

/** Por que a dívida inteira não pode ser paga agora, ou nulo se pode. */
export const recusaDeQuitar = (partida: Partida): RecusaPagamento | null =>
  recusaDoPagamento(partida, restante(partida.divida));

/** Não muda nada depois de a dívida acabar ou enquanto falta responder à última chance. */
export function ligarAutomatico(partida: Partida, sim: boolean): void {
  if (partida.falida || partida.ultimaChance || restante(partida.divida) === 0) return;
  partida.divida.automatico = sim;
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

/** Por que o pagamento automático, ligado, não pagou. Nulo se estava desligado. */
export type FalhaDoAutomatico = { motivo: 'saldo'; faltou: number } | { motivo: 'reserva' } | null;

/**
 * O pagamento automático, no fim da semana `terminada`. São regras dele, todas aqui:
 * paga tudo ou nada; respeita a reserva do computador, como qualquer pagamento; e,
 * se não puder pagar, continua ligado para o próximo vencimento.
 */
function pagarSozinho(partida: Partida, terminada: number): { falha: FalhaDoAutomatico; acontecimentos: Acontecimento[] } {
  const { divida } = partida;
  if (!divida.automatico) return { falha: null, acontecimentos: [] };
  const centavos = restante(divida);
  const { recusa, acontecimentos } = pagar(partida, centavos);
  if (recusa === 'reserva-do-computador') return { falha: { motivo: 'reserva' }, acontecimentos };
  if (recusa) return { falha: { motivo: 'saldo', faltou: centavos - partida.dinheiro }, acontecimentos };
  return {
    falha: null,
    acontecimentos: [{ tipo: 'pagamento-automatico', centavos, semana: terminada }, ...acontecimentos],
  };
}

/**
 * O que a dívida causa no fim de uma semana. Quitada, nada. No último prazo, se o
 * jogador tiver como quitar, abre a última chance, e a semana seguinte não começa.
 */
export function vencerSemana(partida: Partida, terminada: number): Acontecimento[] {
  const { divida } = partida;
  if (restante(divida) === 0) return [];
  if (terminada === SEMANA_MULTA - 1 || terminada === SEMANA_FALENCIA - 1) return [{ tipo: 'ultima-semana' }];
  if (terminada !== SEMANA_MULTA && terminada !== SEMANA_FALENCIA) return [];

  const { falha, acontecimentos } = pagarSozinho(partida, terminada);
  if (restante(divida) === 0) return acontecimentos;
  if (terminada === SEMANA_MULTA) {
    divida.multa = multaSobre(restante(divida));
    divida.total += divida.multa;
    return [{ tipo: 'multa', multa: divida.multa, restante: restante(divida), falha }];
  }
  if (recusaDeQuitar(partida) === null) {
    partida.ultimaChance = { sobra: 0 };
    return [];
  }
  partida.falida = true;
  return [{ tipo: 'falencia', causa: falha?.motivo === 'saldo' ? 'automatico-sem-saldo' : 'prazo' }];
}
