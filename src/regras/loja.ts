import type { Objeto, TipoObjeto } from './construcao';
import type { Partida } from './partida';

export interface Produto {
  categoria: 'computadores';
  descricao: string;
  /** Em centavos. */
  preco: number;
  /** Vendidos sempre juntos. */
  componentes: readonly string[];
}

/** O que está à venda. Nome e dimensões vêm do CATALOGO de móveis, que tem as mesmas chaves. */
export const PRODUTOS: Record<TipoObjeto, Produto> = {
  'kit-basico': {
    categoria: 'computadores',
    descricao: 'Um computador simples, com mesa e cadeira, para começar na garagem.',
    preco: 300_00,
    componentes: ['Mesa', 'Monitor', 'Mouse', 'Teclado', 'Gabinete', 'Cadeira'],
  },
};

export const ESTOQUE_MAXIMO = 5;
export const ESTOQUE_INICIAL: Readonly<Record<TipoObjeto, number>> = { 'kit-basico': ESTOQUE_MAXIMO };

export interface CompraPendente {
  tipo: TipoObjeto;
  /** O que foi pago, para devolver exatamente isso. */
  preco: number;
}

export type Recusa = 'falida' | 'ultima-chance' | 'compra-pendente' | 'sem-estoque' | 'sem-saldo';

/** Por que a compra não pode ser feita agora, ou nulo se pode. */
export function recusaDe(partida: Partida, tipo: TipoObjeto): Recusa | null {
  if (partida.falida) return 'falida';
  if (partida.ultimaChance) return 'ultima-chance';
  if (partida.compraPendente) return 'compra-pendente';
  if (partida.estoque[tipo] < 1) return 'sem-estoque';
  if (partida.dinheiro < PRODUTOS[tipo].preco) return 'sem-saldo';
  return null;
}

/** Cobra e reserva a unidade, que fica à espera de um lugar. Se recusar, nada muda. */
export function comprar(partida: Partida, tipo: TipoObjeto): Recusa | null {
  const recusa = recusaDe(partida, tipo);
  if (recusa) return recusa;
  const { preco } = PRODUTOS[tipo];
  partida.dinheiro -= preco;
  partida.estoque[tipo] -= 1;
  partida.compraPendente = { tipo, preco };
  return null;
}

/** Entrega o produto já pago. Quem chama garante que o lugar é válido. */
export function concluirCompra(partida: Partida, objeto: Objeto): boolean {
  if (partida.compraPendente?.tipo !== objeto.tipo) return false;
  partida.compraPendente = null;
  partida.objetos = [...partida.objetos, objeto];
  return true;
}

/** Devolve o dinheiro e a unidade, sem passar do máximo se o estoque foi reposto no meio. */
export function desistirDaCompra(partida: Partida): boolean {
  const { compraPendente } = partida;
  if (!compraPendente) return false;
  const { tipo, preco } = compraPendente;
  partida.compraPendente = null;
  partida.dinheiro += preco;
  partida.estoque[tipo] = Math.min(ESTOQUE_MAXIMO, partida.estoque[tipo] + 1);
  return true;
}
