import type Phaser from 'phaser';
import { Orientacao, type Direcao } from '../regras/direcao';
import type { Retangulo, Vetor } from '../regras/geometria';
import { VELOCIDADE, mover, normalizar } from '../regras/movimento';
import type { Partida } from '../regras/partida';
import { CAMADA } from './camadas';

/** Quadros da folha gerada em ferramentas/gerar_arte.py. */
export const QUADRO = { largura: 32, altura: 48 };
const COLUNAS = 12;
/** Altura dos pés dentro do quadro. */
const PES = 43;
/** Onde há desenho no quadro, somando todas as poses. */
const DESENHO: Retangulo = { x: 3, y: 4, largura: 26, altura: 44 };

/** Linha da folha de cada direção; as do lado oeste são espelhadas. */
const LINHAS: Record<Direcao, { linha: number; espelhar: boolean }> = {
  sul: { linha: 0, espelhar: false },
  sudeste: { linha: 1, espelhar: false },
  leste: { linha: 2, espelhar: false },
  nordeste: { linha: 3, espelhar: false },
  norte: { linha: 4, espelhar: false },
  sudoeste: { linha: 1, espelhar: true },
  oeste: { linha: 2, espelhar: true },
  noroeste: { linha: 3, espelhar: true },
};

/** Área desenhada, em pixels do mundo, de quem está com os pés em `p`. */
export function areaDoPersonagem(p: Vetor): Retangulo {
  return { ...DESENHO, x: p.x - QUADRO.largura / 2 + DESENHO.x, y: p.y - PES + DESENHO.y };
}

export class Personagem {
  posicao: Vetor;
  readonly orientacao: Orientacao;
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly sombra: Phaser.GameObjects.Image;

  constructor(cena: Phaser.Scene, inicio: Partida['personagem']) {
    Personagem.criarAnimacoes(cena);
    this.posicao = { x: inicio.x, y: inicio.y };
    this.orientacao = new Orientacao(inicio.direcao);
    this.sombra = cena.add.image(0, 0, 'sombra').setDepth(CAMADA.sombra);
    this.sprite = cena.add.sprite(0, 0, 'personagem').setOrigin(0.5, PES / QUADRO.altura);
    this.mostrar(false, 0);
  }

  /** `comando` tem comprimento de 0 a 1; valores menores andam mais devagar. */
  atualizar(comando: Vetor, dt: number, obstaculos: readonly Retangulo[]): void {
    const v = normalizar(comando);
    const deslocamento = { x: v.x * VELOCIDADE * dt, y: v.y * VELOCIDADE * dt };
    this.ir(mover(this.posicao, deslocamento, obstaculos), v, dt);
  }

  /** Vai para uma posição já resolvida com as colisões. `v` é para onde anda, de 0 a 1. */
  ir(posicao: Vetor, v: Vetor, dt: number): void {
    const antes = this.posicao;
    this.posicao = { ...posicao };
    this.orientacao.atualizar(v, dt);
    // Empurrando a parede o personagem não sai do lugar, então também não caminha.
    const andou = Math.hypot(this.posicao.x - antes.x, this.posicao.y - antes.y) > 0.001;
    this.mostrar(andou, Math.hypot(v.x, v.y));
  }

  /** Enquanto ele está sentado, quem o desenha é o computador. */
  esconder(sim: boolean): void {
    this.sprite.setVisible(!sim);
    this.sombra.setVisible(!sim);
  }

  private mostrar(andando: boolean, intensidade: number): void {
    const { linha, espelhar } = LINHAS[this.orientacao.atual];
    this.sprite.setFlipX(espelhar);
    this.sprite.play(`${andando ? 'andar' : 'parado'}-${linha}`, true);
    this.sprite.anims.timeScale = andando ? Math.max(0.5, intensidade) : 1;
    this.sprite.setPosition(this.posicao.x, this.posicao.y).setDepth(this.posicao.y);
    this.sombra.setPosition(this.posicao.x, this.posicao.y);
  }

  private static criarAnimacoes(cena: Phaser.Scene): void {
    if (cena.anims.exists('parado-0')) return; // são do jogo, não da cena, e continuam ao recomeçar
    for (let linha = 0; linha < 5; linha++) {
      const quadro = (coluna: number, duration = 0) => ({
        key: 'personagem',
        frame: linha * COLUNAS + coluna,
        duration,
      });
      // Respira devagar e pisca rápido de vez em quando.
      cena.anims.create({
        key: `parado-${linha}`,
        frames: [
          quadro(0, 700), quadro(1, 700), quadro(0, 700), quadro(1, 700),
          quadro(0, 500), quadro(2, 120), quadro(0, 80), quadro(1, 700),
        ],
        frameRate: 1000,
        repeat: -1,
      });
      cena.anims.create({
        key: `andar-${linha}`,
        frames: [4, 5, 6, 7, 8, 9, 10, 11].map((coluna) => quadro(coluna)),
        frameRate: 15,
        repeat: -1,
      });
    }
  }
}
