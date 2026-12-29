import type { Vetor } from './geometria';

/** Em ordem horária a partir do leste, com o eixo Y apontando para baixo. */
export const DIRECOES = [
  'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste', 'norte', 'nordeste',
] as const;
export type Direcao = (typeof DIRECOES)[number];

export function direcaoDe(v: Vetor): Direcao {
  const setor = Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4));
  return DIRECOES[(setor + 8) % 8]!;
}

/** Tempo para confirmar a troca de uma diagonal para um lado vizinho. */
const TOLERANCIA = 0.07;

/**
 * Guarda para onde o personagem olha. Ninguém solta duas teclas no mesmo
 * instante; sem a tolerância, parar após andar na diagonal viraria o
 * personagem para um dos lados.
 */
export class Orientacao {
  private pendente = 0;

  constructor(public atual: Direcao = 'sul') {}

  atualizar(v: Vetor, dt: number): Direcao {
    if (v.x === 0 && v.y === 0) {
      this.pendente = 0;
      return this.atual;
    }
    const nova = direcaoDe(v);
    const de = DIRECOES.indexOf(this.atual);
    const distancia = Math.abs(de - DIRECOES.indexOf(nova));
    const saindoDaDiagonal = de % 2 === 1 && (distancia === 1 || distancia === 7);
    this.pendente = saindoDaDiagonal ? this.pendente + dt : 0;
    if (!saindoDaDiagonal || this.pendente >= TOLERANCIA) {
      this.atual = nova;
      this.pendente = 0;
    }
    return this.atual;
  }
}
