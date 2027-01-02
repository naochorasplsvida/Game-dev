import { CARRO_INICIAL } from './carro';
import type { Objeto, TipoObjeto } from './construcao';
import type { Direcao } from './direcao';
import { GARAGEM_INICIAL, type Garagem } from './garagem';
import { ESTOQUE_INICIAL, type CompraPendente } from './loja';
import { criarTrabalhos, type Trabalhos } from './trabalhos';

/** Aumentar sempre que o formato de `Partida` mudar. */
export const VERSAO_PARTIDA = 6;

/** Estado da partida, só com dados que cabem em JSON. Dinheiro é sempre em centavos inteiros. */
export interface Partida {
  versao: number;
  /** Tempo de jogo desde o começo, em ms. A semana e a reposição do estoque saem daqui. */
  tempo: number;
  /** Fim da partida: nada mais avança. */
  falida: boolean;
  /**
   * O último prazo venceu e o jogador, que tem como quitar, ainda não respondeu.
   * O tempo para na virada; `sobra`, em ms, é o que ainda faltava passar naquele
   * momento e só corre se a dívida for paga. Nulo fora disso.
   */
  ultimaChance: { sobra: number } | null;
  dinheiro: number;
  divida: Divida;
  /** Unidades à venda de cada produto. */
  estoque: Record<TipoObjeto, number>;
  /** Produto já pago que ainda não tem lugar na garagem. */
  compraPendente: CompraPendente | null;
  personagem: { x: number; y: number; direcao: Direcao };
  garagem: Garagem;
  objetos: Objeto[];
  trabalhos: Trabalhos;
}

export interface Divida {
  /** O empréstimo mais a multa. */
  total: number;
  /** Zero até a multa entrar, uma vez só. */
  multa: number;
  pago: number;
  /** O jogo quita sozinho no vencimento. */
  automatico: boolean;
}

/** O que ainda falta pagar. É sempre calculado, para nunca discordar do total e do que foi pago. */
export const restante = ({ total, pago }: Divida): number => total - pago;

/** O dinheiro do começo é o do empréstimo. */
export const EMPRESTIMO = 1000_00;

/** Na frente do carro, no meio do piso que sobra até a parede. */
const INICIO = { x: 256, y: 240 };

/** Com a mesma semente, os mesmos trabalhos aparecem nas mesmas horas. O jogo usa `sortearSemente`. */
export function criarPartida(semente = 0): Partida {
  return {
    versao: VERSAO_PARTIDA,
    tempo: 0,
    falida: false,
    ultimaChance: null,
    dinheiro: EMPRESTIMO,
    divida: { total: EMPRESTIMO, multa: 0, pago: 0, automatico: false },
    estoque: { ...ESTOQUE_INICIAL },
    compraPendente: null,
    personagem: { ...INICIO, direcao: 'sul' },
    garagem: { ...GARAGEM_INICIAL, carro: { ...CARRO_INICIAL } },
    objetos: [],
    trabalhos: criarTrabalhos(semente),
  };
}

/** Exemplos: "R$ 1.000" e "R$ 12,50". */
export function formatarDinheiro(centavos: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: centavos % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100);
}

export type Leitura =
  | { centavos: number }
  /** `ambiguo`: só números e separadores, mas fora do formato brasileiro, como "1,234" e "300.50". */
  | { erro: 'vazio' | 'ambiguo' | 'invalido' };

/**
 * Lê um valor digitado: "300", "1.234,56" e "R$ 50". O ponto só separa milhares
 * e a vírgula só separa centavos; na dúvida, recusa em vez de adivinhar.
 */
export function lerDinheiro(texto: string): Leitura {
  const valor = texto.trim().replace(/^R\$\s*/i, '');
  if (valor === '') return { erro: 'vazio' };
  const partes = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(valor);
  if (!partes) return { erro: /^[\d.,]*\d[\d.,]*$/.test(valor) ? 'ambiguo' : 'invalido' };
  const reais = Number(partes[1]!.replaceAll('.', ''));
  const centavos = reais * 100 + Number((partes[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(centavos) ? { centavos } : { erro: 'invalido' };
}
