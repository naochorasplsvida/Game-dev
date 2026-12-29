import type Phaser from 'phaser';
import type { Retangulo, Vetor } from '../regras/geometria';
import { CAMADA } from './camadas';

const ESCURO = 0x241b2e;
const CLARO = 0xf7efe2;
/** Largura mínima: em pixels CSS, para ser vista de longe, e do mundo. */
const LARGURA = { tela: 28, mundo: 24 };
const ACHATAMENTO = 0.6;
/** Espessura de cada linha, em pixels CSS. */
const LINHA = 2;
const SURGIR = { escala: 1.4, segundos: 0.12 };

/** Anel no piso, no lugar em que o personagem vai parar. */
export class MarcaDestino {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly semAnimacao = window.matchMedia('(prefers-reduced-motion: reduce)');
  private ponto: Vetor | null = null;
  private tempo = 0;

  constructor(cena: Phaser.Scene) {
    this.g = cena.add.graphics().setDepth(CAMADA.marcas);
  }

  /** Chamar a cada quadro. `px` é um pixel CSS em pixels do mundo; sem ponto, não há marca. */
  desenhar(ponto: Vetor | null, px: number, dt: number): void {
    this.g.clear();
    if (ponto !== this.ponto) this.tempo = 0; // cada escolha surge de novo
    this.ponto = ponto;
    if (!ponto) return;
    this.tempo += dt;
    const falta = this.semAnimacao.matches ? 0 : Math.max(0, 1 - this.tempo / SURGIR.segundos);
    const escala = 1 + (SURGIR.escala - 1) * falta;
    const largura = larguraDa(px) * escala;
    for (const [cor, espessura] of [[ESCURO, LINHA * 3], [CLARO, LINHA]] as const) {
      this.g.lineStyle(espessura * px, cor, 1);
      this.g.strokeEllipse(ponto.x, ponto.y, largura, largura * ACHATAMENTO, 48);
    }
  }

  /** Área que a marca ocupa no mundo, com as linhas. */
  static area(ponto: Vetor, px: number): Retangulo {
    const borda = LINHA * 3 * px;
    const largura = larguraDa(px) + borda;
    const altura = larguraDa(px) * ACHATAMENTO + borda;
    return { x: ponto.x - largura / 2, y: ponto.y - altura / 2, largura, altura };
  }
}

const larguraDa = (px: number): number => Math.max(LARGURA.tela * px, LARGURA.mundo);
