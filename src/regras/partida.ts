import type { Objeto, TipoObjeto } from './construcao';
import type { Direcao } from './direcao';
import { GARAGEM_INICIAL, centro, type Garagem } from './garagem';
import { ESTOQUE_INICIAL, type CompraPendente } from './loja';
import { CICLO_REPOSICAO } from './relogio';

/** Aumentar sempre que o formato de `Partida` mudar. */
export const VERSAO_PARTIDA = 2;

/** Estado da partida, só com dados que cabem em JSON. Dinheiro é sempre em centavos inteiros. */
export interface Partida {
  versao: number;
  dinheiro: number;
  divida: Divida;
  /** Unidades à venda de cada produto. */
  estoque: Record<TipoObjeto, number>;
  /** Quanto falta para a reposição do estoque, em ms de jogo. */
  proximaReposicao: number;
  /** Produto já pago que ainda não tem lugar na garagem. */
  compraPendente: CompraPendente | null;
  personagem: { x: number; y: number; direcao: Direcao };
  garagem: Garagem;
  objetos: Objeto[];
}

export interface Divida {
  total: number;
  pago: number;
}

/** O que ainda falta pagar. É sempre calculado, para nunca discordar do total e do que foi pago. */
export const restante = ({ total, pago }: Divida): number => total - pago;

/** O dinheiro do começo é o do empréstimo. */
export const EMPRESTIMO = 1000_00;

/**
 * Provisório: existe só até a loja abrir. Para a partida começar sem o kit,
 * troque por `[]`.
 */
const OBJETOS_INICIAIS: readonly Objeto[] = [
  { id: 1, tipo: 'kit-basico', coluna: 1, linha: 0, rotacao: 'sul' },
];

export function criarPartida(): Partida {
  return {
    versao: VERSAO_PARTIDA,
    dinheiro: EMPRESTIMO,
    divida: { total: EMPRESTIMO, pago: 0 },
    estoque: { ...ESTOQUE_INICIAL },
    proximaReposicao: CICLO_REPOSICAO,
    compraPendente: null,
    personagem: { ...centro(GARAGEM_INICIAL), direcao: 'sul' },
    garagem: { ...GARAGEM_INICIAL },
    objetos: OBJETOS_INICIAIS.map((o) => ({ ...o })),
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
