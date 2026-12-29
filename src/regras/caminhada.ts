import type { Retangulo, Vetor } from './geometria';
import { VELOCIDADE, mover } from './movimento';

/** Trechos menores do que isto, em pixels do mundo, não viram o personagem. */
const TRECHO_CURTO = 8;
const TEMPO_PARADO = 0.5;
/** Quanto o caminho que falta precisa encolher nesse tempo para contar como avanço. */
const AVANCO_MINIMO = 1;

export interface Passo {
  posicao: Vetor;
  /** Para onde o personagem anda, com comprimento 1. */
  sentido: Vetor;
  situacao: 'andando' | 'chegou' | 'preso';
}

/** Segue uma rota, ponto a ponto, com a mesma colisão e velocidade do modo manual. */
export class Caminhada {
  private readonly faltam: Vetor[];
  private sentido: Vetor;
  private menorResto = Infinity;
  private parado = 0;

  constructor(de: Vetor, rota: readonly Vetor[]) {
    this.faltam = [...rota];
    this.sentido = sentidoDe(de, rota[0]!);
  }

  avancar(origem: Vetor, dt: number, obstaculos: readonly Retangulo[]): Passo {
    let posicao = origem;
    let folego = VELOCIDADE * dt;
    // Com FPS baixo um quadro pode passar por mais de um ponto, sem pular nenhum.
    while (folego > 0 && this.faltam.length > 0) {
      const alvo = this.faltam[0]!;
      const distancia = Math.hypot(alvo.x - posicao.x, alvo.y - posicao.y);
      const parte = distancia > folego ? folego / distancia : 1;
      const passo = { x: (alvo.x - posicao.x) * parte, y: (alvo.y - posicao.y) * parte };
      const destino = parte === 1 ? alvo : { x: posicao.x + passo.x, y: posicao.y + passo.y };
      posicao = mover(posicao, passo, obstaculos);
      folego = parte === 1 ? folego - distancia : 0;
      if (Math.hypot(posicao.x - destino.x, posicao.y - destino.y) > 0.01) break; // algo segurou
      if (parte === 1) this.passarPor(alvo);
      posicao = destino; // sem a sobra do arredondamento
    }
    const situacao = this.faltam.length === 0 ? 'chegou' : this.avancou(posicao, dt) ? 'andando' : 'preso';
    return { posicao, sentido: this.sentido, situacao };
  }

  private passarPor(ponto: Vetor): void {
    this.faltam.shift();
    const proximo = this.faltam[0];
    if (proximo && Math.hypot(proximo.x - ponto.x, proximo.y - ponto.y) >= TRECHO_CURTO) {
      this.sentido = sentidoDe(ponto, proximo);
    }
  }

  /** Conta o tempo sem avançar. Ir e voltar no mesmo lugar também é não avançar. */
  private avancou(posicao: Vetor, dt: number): boolean {
    let resto = 0;
    let anterior = posicao;
    for (const p of this.faltam) {
      resto += Math.hypot(p.x - anterior.x, p.y - anterior.y);
      anterior = p;
    }
    if (resto <= this.menorResto - AVANCO_MINIMO) {
      this.menorResto = resto;
      this.parado = 0;
    } else {
      this.parado += dt;
    }
    return this.parado < TEMPO_PARADO;
  }
}

function sentidoDe(de: Vetor, ate: Vetor): Vetor {
  const distancia = Math.hypot(ate.x - de.x, ate.y - de.y);
  return distancia === 0 ? { x: 0, y: 0 } : { x: (ate.x - de.x) / distancia, y: (ate.y - de.y) / distancia };
}
