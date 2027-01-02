/** Uma semente qualquer para uma partida nova. Só ela vem do acaso; o resto da partida sai dela. */
export const sortearSemente = (): number => Math.floor(Math.random() * 2 ** 32);

/**
 * Número de 0 a 1, sem o 1, que só depende da semente, e a avança (mulberry32).
 * A mesma semente dá sempre a mesma sequência, então ela pode ser salva.
 */
export function sortear(estado: { semente: number }): number {
  estado.semente = (estado.semente + 0x6d2b79f5) >>> 0;
  let n = estado.semente;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
}
