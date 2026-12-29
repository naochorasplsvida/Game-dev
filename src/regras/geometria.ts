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

/** Menor retângulo que contém os dois. */
export function unir(a: Retangulo, b: Retangulo): Retangulo {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    largura: Math.max(a.x + a.largura, b.x + b.largura) - x,
    altura: Math.max(a.y + a.altura, b.y + b.altura) - y,
  };
}

export const limitar = (valor: number, minimo: number, maximo: number): number =>
  Math.min(maximo, Math.max(minimo, valor));
