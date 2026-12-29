import type { Objeto } from './construcao';
import type { Direcao } from './direcao';
import { GARAGEM_INICIAL, centro, type Garagem } from './garagem';

/** Aumentar sempre que o formato de `Partida` mudar. */
export const VERSAO_PARTIDA = 1;

/** Estado da partida, só com dados que cabem em JSON. Dinheiro é sempre em centavos inteiros. */
export interface Partida {
  versao: number;
  dinheiro: number;
  personagem: { x: number; y: number; direcao: Direcao };
  garagem: Garagem;
  objetos: Objeto[];
}

export const DINHEIRO_INICIAL = 1000_00;

export function criarPartida(): Partida {
  return {
    versao: VERSAO_PARTIDA,
    dinheiro: DINHEIRO_INICIAL,
    personagem: { ...centro(GARAGEM_INICIAL), direcao: 'sul' },
    garagem: { ...GARAGEM_INICIAL },
    // Provisório: a Etapa 3 remove este kit, que passa a ser comprado na loja.
    objetos: [{ id: 1, tipo: 'kit-basico', coluna: 1, linha: 0, rotacao: 'sul' }],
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
