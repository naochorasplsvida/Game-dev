/** Estado da partida. Valores em dinheiro são sempre centavos inteiros. */
export interface Partida {
  dinheiro: number;
}

export const DINHEIRO_INICIAL = 1000_00;

export function criarPartida(): Partida {
  return { dinheiro: DINHEIRO_INICIAL };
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
