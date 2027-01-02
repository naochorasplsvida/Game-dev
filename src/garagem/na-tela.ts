import type Phaser from 'phaser';
import type { ControleCamera } from '../entrada/controle-camera';
import type { HudContextual } from '../hud/hud-contextual';
import type { Tela } from '../regras/camera';
import { contem, retanguloDe, type Objeto } from '../regras/construcao';
import { deslocamentoParaMostrar } from '../regras/espaco-tela';
import type { Retangulo, Vetor } from '../regras/geometria';
import type { Partida } from '../regras/partida';
import type { DesenhoCarro } from './carro';
import { profundidade, type Moveis } from './moveis';

/** Em pixels CSS. */
const TOQUE_MINIMO = 44;

/** Relação entre a garagem e a tela: o que está sob um ponto e onde cada coisa aparece. */
export class NaTela {
  constructor(
    private readonly cena: Phaser.Scene,
    private readonly partida: Partida,
    private readonly camera: ControleCamera,
    private readonly moveis: Moveis,
    private readonly carro: DesenhoCarro,
    private readonly hud: HudContextual,
    /** Pixels do canvas por pixel CSS. */
    readonly densidade: () => number,
  ) {}

  /** Um pixel CSS em pixels do mundo. */
  get px(): number {
    return this.densidade() / this.camera.vista.zoom;
  }

  /** O objeto desenhado mais à frente sob o ponto, em pixels do canvas. */
  objetoEm(ponto: Vetor): Objeto | undefined {
    return this.partida.objetos
      .filter((o) => this.acerta(o, ponto))
      .sort((a, b) => profundidade(b) - profundidade(a))[0];
  }

  /** Um móvel na frente do carro vem antes: consultar `objetoEm` primeiro. */
  noCarro(ponto: Vetor): boolean {
    return this.partida.garagem.carro !== null && contem(this.camera.paraTela(this.carro.area()), ponto);
  }

  acerta(o: Objeto, ponto: Vetor): boolean {
    const r = this.camera.paraTela(this.moveis.area(o));
    const minimo = TOQUE_MINIMO * this.densidade();
    const sobraX = Math.max(0, minimo - r.largura) / 2;
    const sobraY = Math.max(0, minimo - r.altura) / 2;
    return (
      ponto.x >= r.x - sobraX && ponto.x <= r.x + r.largura + sobraX &&
      ponto.y >= r.y - sobraY && ponto.y <= r.y + r.altura + sobraY
    );
  }

  /** Com o teclado, a câmera desliza o mínimo para a base ficar à vista. */
  trazer(o: Objeto): void {
    const d = deslocamentoParaMostrar(this.areaCss(retanguloDe(o)), this.telaCss(), this.hud.ocupados());
    const css = this.densidade();
    if (d.x !== 0 || d.y !== 0) this.camera.deslizar(-d.x * css, -d.y * css);
  }

  telaCanvas(): Tela {
    const { width: largura, height: altura } = this.cena.scale.gameSize;
    return { largura, altura };
  }

  telaCss(): Tela {
    const { largura, altura } = this.telaCanvas();
    const css = this.densidade();
    return { largura: largura / css, altura: altura / css };
  }

  /** Área do mundo em pixels CSS da tela. */
  areaCss(area: Retangulo): Retangulo {
    const r = this.camera.paraTela(area);
    const css = this.densidade();
    return { x: r.x / css, y: r.y / css, largura: r.largura / css, altura: r.altura / css };
  }
}
