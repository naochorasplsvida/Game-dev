import type { Carro } from './carro';
import type { Retangulo, Vetor } from './geometria';

/** Lado de uma célula do piso, em pixels do mundo. */
export const CELULA = 32;

export const ALTURA_PAREDE_FUNDO = 80;
export const ESPESSURA_PAREDE = 16;

/** Espessura usada só na colisão, com folga para nada atravessar. */
const ESPESSURA_SOLIDA = 64;

/**
 * Tamanho da garagem em células, e o que já faz parte dela. Piso, paredes, colisão,
 * câmera e desenho derivam daqui, então ampliar a garagem é só mudar estes números.
 */
export interface Garagem {
  colunas: number;
  linhas: number;
  /** Ocupa parte do piso. Nulo depois de sair. */
  carro: Carro | null;
}

/** Ainda sem o carro, que entra com a partida. */
export const GARAGEM_INICIAL: Garagem = { colunas: 16, linhas: 10, carro: null };

/** Área em que se pode andar. A origem do mundo é o canto superior esquerdo do piso. */
export function areaPiso(g: Garagem): Retangulo {
  return { x: 0, y: 0, largura: g.colunas * CELULA, altura: g.linhas * CELULA };
}

/** Tudo o que é desenhado da garagem, incluindo as paredes. */
export function areaTotal(g: Garagem): Retangulo {
  const piso = areaPiso(g);
  const topo = ESPESSURA_PAREDE + ALTURA_PAREDE_FUNDO;
  return {
    x: -ESPESSURA_PAREDE,
    y: -topo,
    largura: piso.largura + ESPESSURA_PAREDE * 2,
    altura: piso.altura + topo + ESPESSURA_PAREDE,
  };
}

export function paredes(g: Garagem): Retangulo[] {
  const { largura, altura } = areaPiso(g);
  const e = ESPESSURA_SOLIDA;
  return [
    { x: -e, y: -e, largura: largura + e * 2, altura: e },
    { x: -e, y: altura, largura: largura + e * 2, altura: e },
    { x: -e, y: 0, largura: e, altura },
    { x: largura, y: 0, largura: e, altura },
  ];
}

export function centro(g: Garagem): Vetor {
  const { largura, altura } = areaPiso(g);
  return { x: largura / 2, y: altura / 2 };
}
