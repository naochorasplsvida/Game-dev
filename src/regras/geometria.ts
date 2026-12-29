export interface Vetor {
  x: number;
  y: number;
}

/** Retângulo com origem no canto superior esquerdo. */
export interface Retangulo {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export const limitar = (valor: number, minimo: number, maximo: number): number =>
  Math.min(maximo, Math.max(minimo, valor));
