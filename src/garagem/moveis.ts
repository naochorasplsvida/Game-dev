import type Phaser from 'phaser';
import { CATALOGO, ROTACOES, retanguloDe, type Objeto, type Rotacao } from '../regras/construcao';
import type { Retangulo, Vetor } from '../regras/geometria';
import { Contorno } from './contorno';

/** Quadros de src/assets/kit-basico.png, um por rotação, na ordem de ROTACOES. */
export const QUADRO_KIT = { largura: 128, altura: 144 };
/** Borda de baixo da área ocupada dentro do quadro. */
const BASE = 140;
const DURACAO_VOLTA = 150;

/** Desenho dos objetos da partida e do contorno do que está selecionado. */
export class Moveis {
  private readonly sprites = new Map<number, Phaser.GameObjects.Sprite>();
  private readonly contorno: Contorno;
  /** Onde há desenho em cada quadro, em pixels a partir da base central. */
  private readonly desenho: Record<Rotacao, Retangulo>;

  constructor(private readonly cena: Phaser.Scene) {
    this.contorno = new Contorno(cena, 'kit-basico', QUADRO_KIT, BASE / QUADRO_KIT.altura);
    this.desenho = Object.fromEntries(ROTACOES.map((rotacao, i) => {
      const caixa = this.contorno.caixas[i]!;
      return [rotacao, { ...caixa, x: caixa.x - QUADRO_KIT.largura / 2, y: caixa.y - BASE }];
    })) as Record<Rotacao, Retangulo>;
  }

  /**
   * Põe cada objeto no lugar e tira os que saíram da lista. `solto` é o que está
   * sendo movido, meio transparente; se for uma compra, ainda não está na lista.
   */
  mostrar(objetos: readonly Objeto[], solto: Objeto | null): void {
    const todos = solto && !objetos.some((o) => o.id === solto.id) ? [...objetos, solto] : objetos;
    for (const [id, sprite] of this.sprites) {
      if (todos.some((o) => o.id === id)) continue;
      this.cena.tweens.killTweensOf(sprite);
      sprite.destroy();
      this.sprites.delete(id);
    }
    for (const o of todos) {
      const desenhado = solto?.id === o.id ? solto : o;
      const sprite = this.sprites.get(o.id) ?? this.criar(o.id);
      this.cena.tweens.killTweensOf(sprite);
      const { x, y } = ancora(desenhado);
      sprite
        .setFrame(ROTACOES.indexOf(desenhado.rotacao))
        .setPosition(x, y)
        .setDepth(profundidade(desenhado) + (desenhado === solto ? 0.5 : 0))
        .setAlpha(desenhado === solto ? 0.6 : 1);
    }
  }

  /** Desliza o objeto de `de` até o lugar em que ele já foi posto por `mostrar`. */
  deslizar(de: Objeto): void {
    const sprite = this.sprites.get(de.id);
    if (!sprite) return;
    const { x, y } = sprite;
    sprite.setPosition(ancora(de).x, ancora(de).y);
    this.cena.tweens.add({ targets: sprite, x, y, duration: DURACAO_VOLTA, ease: 'Sine.easeOut' });
  }

  /** `espessura` é a de cada uma das duas linhas, em pixels do mundo. */
  contornar(o: Objeto | null, espessura: number): void {
    const sprite = o && this.sprites.get(o.id);
    this.contorno.mostrar(sprite ?? null, espessura);
  }

  /** Desenho inteiro mais a base, em pixels do mundo. */
  area(o: Objeto): Retangulo {
    const base = retanguloDe(o);
    const desenho = this.desenho[o.rotacao];
    const { x, y } = ancora(o);
    const topo = Math.min(base.y, y + desenho.y);
    const esquerda = Math.min(base.x, x + desenho.x);
    return {
      x: esquerda,
      y: topo,
      largura: Math.max(base.x + base.largura, x + desenho.x + desenho.largura) - esquerda,
      altura: base.y + base.altura - topo,
    };
  }

  private criar(id: number): Phaser.GameObjects.Sprite {
    const sprite = this.cena.add
      .sprite(0, 0, 'kit-basico')
      .setOrigin(0.5, BASE / QUADRO_KIT.altura);
    this.sprites.set(id, sprite);
    return sprite;
  }
}

/** Meio da borda de baixo da área ocupada. */
function ancora(o: Objeto): Vetor {
  const r = retanguloDe(o);
  return { x: r.x + r.largura / 2, y: r.y + r.altura };
}

export function profundidade(o: Objeto): number {
  return retanguloDe(o).y + CATALOGO[o.tipo].base[o.rotacao];
}
