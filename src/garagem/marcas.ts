import type Phaser from 'phaser';
import { areaDoCarro } from '../regras/carro';
import { pontoDeUso, retanguloDe, type Objeto, type Rotacao } from '../regras/construcao';
import { CELULA, areaPiso, type Garagem } from '../regras/garagem';
import type { Retangulo } from '../regras/geometria';
import type { EstadoConstrucao } from '../regras/modo-construcao';
import { CAMADA } from './camadas';

const ESCURO = 0x241b2e;
const CLARO = 0xf7efe2;
const VERDE = 0x7ddba3;
const VERMELHO = 0xff9d94;

/** Para onde aponta a seta: da frente do móvel para ele. */
const PARA_O_MOVEL: Record<Rotacao, readonly [number, number]> = {
  sul: [0, -1], oeste: [1, 0], norte: [0, 1], leste: [-1, 0],
};

/** Grade e indicações do modo de construção, desenhadas no piso. */
export class Marcas {
  private readonly g: Phaser.GameObjects.Graphics;
  /** Um pixel CSS em pixels do mundo, para as linhas não mudarem com o zoom. */
  private px = 1;

  constructor(cena: Phaser.Scene) {
    this.g = cena.add.graphics().setDepth(CAMADA.marcas);
  }

  desenhar(estado: EstadoConstrucao, garagem: Garagem, px: number): void {
    this.g.clear();
    this.px = px;
    if (estado.tipo === 'normal') return;
    this.grade(garagem);
    if (estado.tipo !== 'movendo') return;

    const { objeto, previa, validade, bloqueados } = estado;
    const base = retanguloDe(previa);
    const piso = areaPiso(garagem);
    this.g.fillStyle(0xffffff, 0.1);
    this.preencher(recortar({ ...base, y: 0, altura: piso.altura }, piso));
    this.preencher(recortar({ ...base, x: 0, largura: piso.largura }, piso));

    if (objeto) {
      const anterior = retanguloDe(objeto);
      if (Object.values(anterior).join() !== Object.values(base).join() || objeto.rotacao !== previa.rotacao) {
        this.contorno(anterior, 1, CLARO, [2, 3]);
      }
    }

    if (garagem.carro) this.area(areaDoCarro(garagem.carro), VERMELHO, true);
    const valido = validade === 'valido';
    this.area(base, valido ? VERDE : VERMELHO, !valido);

    this.frente(previa, validade === 'sem-acesso');
    for (const o of bloqueados) this.frente(o, true);
  }

  /** Célula em frente ao móvel, com uma seta apontando para ele. */
  private frente(o: Objeto, semAcesso: boolean): void {
    const uso = pontoDeUso(o);
    const celula = { x: uso.x - CELULA / 2, y: uso.y - CELULA / 2, largura: CELULA, altura: CELULA };
    if (semAcesso) this.area(celula, VERMELHO, true);
    else this.moldura(celula, CLARO);
    this.seta(uso.x, uso.y, PARA_O_MOVEL[o.rotacao]);
  }

  private grade(garagem: Garagem): void {
    const { largura, altura } = areaPiso(garagem);
    this.g.fillStyle(0xffffff, 0.22);
    for (let x = CELULA; x < largura; x += CELULA) this.g.fillRect(x - this.px / 2, 0, this.px, altura);
    for (let y = CELULA; y < altura; y += CELULA) this.g.fillRect(0, y - this.px / 2, largura, this.px);
  }

  private area(r: Retangulo, cor: number, invalida: boolean): void {
    this.g.fillStyle(cor, 0.35);
    this.preencher(r);
    if (invalida) this.listras(r, cor);
    this.moldura(r, cor, invalida);
  }

  /** Linha colorida com outra escura por fora, que garante o contraste com o piso. */
  private moldura(r: Retangulo, cor: number, tracejada = false): void {
    const fora = this.px * 2;
    this.contorno(
      { x: r.x - fora, y: r.y - fora, largura: r.largura + fora * 2, altura: r.altura + fora * 2 },
      2, ESCURO,
    );
    this.contorno(r, 2, cor, tracejada ? [7, 5] : undefined);
  }

  /** Contorno por dentro do retângulo. `traco` traz o cheio e o vazio, em pixels CSS. */
  private contorno(r: Retangulo, espessura: number, cor: number, traco?: readonly [number, number]): void {
    const e = espessura * this.px;
    const [cheio, vazio] = traco ? [traco[0] * this.px, traco[1] * this.px] : [Infinity, 0];
    this.g.fillStyle(cor, 1);
    for (let d = 0; d < r.largura; d += cheio + vazio) {
      const l = Math.min(cheio, r.largura - d);
      this.g.fillRect(r.x + d, r.y, l, e);
      this.g.fillRect(r.x + d, r.y + r.altura - e, l, e);
    }
    for (let d = 0; d < r.altura; d += cheio + vazio) {
      const a = Math.min(cheio, r.altura - d);
      this.g.fillRect(r.x, r.y + d, e, a);
      this.g.fillRect(r.x + r.largura - e, r.y + d, e, a);
    }
  }

  private listras(r: Retangulo, cor: number): void {
    this.g.lineStyle(this.px * 2, cor, 0.55);
    const passo = this.px * 10;
    for (let soma = passo; soma < r.largura + r.altura; soma += passo) {
      const x0 = Math.max(0, soma - r.altura);
      const x1 = Math.min(r.largura, soma);
      this.g.lineBetween(r.x + x0, r.y + soma - x0, r.x + x1, r.y + soma - x1);
    }
  }

  private seta(x: number, y: number, [dx, dy]: readonly [number, number]): void {
    const triangulo = (ponta: number, base: number, meia: number): void => {
      this.g.fillTriangle(
        x + dx * ponta, y + dy * ponta,
        x - dx * base + dy * meia, y - dy * base + dx * meia,
        x - dx * base - dy * meia, y - dy * base - dx * meia,
      );
    };
    this.g.fillStyle(ESCURO, 1);
    triangulo(11, 8, 13);
    this.g.fillStyle(CLARO, 1);
    triangulo(7, 5, 8);
  }

  private preencher(r: Retangulo): void {
    this.g.fillRect(r.x, r.y, r.largura, r.altura);
  }
}

function recortar(r: Retangulo, limite: Retangulo): Retangulo {
  const x = Math.max(r.x, limite.x);
  const y = Math.max(r.y, limite.y);
  return {
    x,
    y,
    largura: Math.min(r.x + r.largura, limite.x + limite.largura) - x,
    altura: Math.min(r.y + r.altura, limite.y + limite.altura) - y,
  };
}
