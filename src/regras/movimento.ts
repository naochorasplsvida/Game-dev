import type { Retangulo, Vetor } from './geometria';

/** Área dos pés do personagem, que é o que colide. A posição é o centro dela. */
export const CORPO = { largura: 18, altura: 8 };
export const VELOCIDADE = 120;

/** Maior avanço por vez, para não atravessar obstáculos quando o FPS cai. */
const PASSO_MAXIMO = 4;

/** Limita o comprimento a 1, para a diagonal não ser mais rápida. */
export function normalizar(v: Vetor): Vetor {
  const tamanho = Math.hypot(v.x, v.y);
  return tamanho > 1 ? { x: v.x / tamanho, y: v.y / tamanho } : { x: v.x, y: v.y };
}

/** Primeiro obstáculo que o corpo invade em `p`. Só encostar não conta. */
export function encontrarColisao(
  p: Vetor,
  obstaculos: readonly Retangulo[],
): Retangulo | undefined {
  const mx = CORPO.largura / 2;
  const my = CORPO.altura / 2;
  return obstaculos.find(
    (o) =>
      p.x + mx > o.x && p.x - mx < o.x + o.largura && p.y + my > o.y && p.y - my < o.y + o.altura,
  );
}

/**
 * Desloca o corpo e devolve a nova posição. Cada eixo é resolvido em separado,
 * então o personagem desliza ao encostar em uma parede na diagonal.
 */
export function mover(
  origem: Vetor,
  deslocamento: Vetor,
  obstaculos: readonly Retangulo[],
): Vetor {
  const p = { x: origem.x, y: origem.y };
  const maior = Math.max(Math.abs(deslocamento.x), Math.abs(deslocamento.y));
  const passos = Math.max(1, Math.ceil(maior / PASSO_MAXIMO));
  const dx = deslocamento.x / passos;
  const dy = deslocamento.y / passos;

  for (let i = 0; i < passos; i++) {
    if (dx !== 0) {
      p.x += dx;
      const o = encontrarColisao(p, obstaculos);
      if (o) p.x = dx > 0 ? o.x - CORPO.largura / 2 : o.x + o.largura + CORPO.largura / 2;
    }
    if (dy !== 0) {
      p.y += dy;
      const o = encontrarColisao(p, obstaculos);
      if (o) p.y = dy > 0 ? o.y - CORPO.altura / 2 : o.y + o.altura + CORPO.altura / 2;
    }
  }
  return p;
}
