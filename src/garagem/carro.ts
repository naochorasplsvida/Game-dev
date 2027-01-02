import type Phaser from 'phaser';
import { MODELO_CARRO, areaDoCarro, type Carro } from '../regras/carro';
import type { Retangulo } from '../regras/geometria';
import { Contorno } from './contorno';

/** Medidas de src/assets/carro.png. */
const QUADRO = { largura: 128, altura: 182 };
/** Borda de baixo da área ocupada dentro do quadro. */
const BASE = 178;

/** Desenho do carro e o contorno de quando está selecionado. */
export class DesenhoCarro {
  private readonly imagem: Phaser.GameObjects.Image;
  private readonly contorno: Contorno;

  constructor(cena: Phaser.Scene) {
    this.contorno = new Contorno(cena, 'carro', QUADRO, BASE / QUADRO.altura);
    this.imagem = cena.add.image(0, 0, 'carro').setOrigin(0.5, BASE / QUADRO.altura);
  }

  /** Chamar a cada quadro. `movendo` deixa ver a marca do lugar ocupado e o móvel por cima dele. */
  mostrar(carro: Carro | null, movendo: boolean): void {
    this.imagem.setVisible(carro !== null);
    if (!carro) return;
    const { x, y, largura, altura } = areaDoCarro(carro);
    this.imagem
      .setPosition(x + largura / 2, y + altura)
      .setDepth(movendo ? 0 : y + MODELO_CARRO.base)
      .setAlpha(movendo ? 0.6 : 1);
  }

  /** `espessura` é a de cada uma das duas linhas, em pixels do mundo. */
  contornar(selecionado: boolean, espessura: number): void {
    this.contorno.mostrar(selecionado && this.imagem.visible ? this.imagem : null, espessura);
  }

  /** Onde o carro aparece, sem a sombra, em pixels do mundo. */
  area(): Retangulo {
    const caixa = this.contorno.caixas[0]!;
    return {
      ...caixa,
      x: this.imagem.x - QUADRO.largura / 2 + caixa.x,
      y: this.imagem.y - BASE + caixa.y,
    };
  }
}
