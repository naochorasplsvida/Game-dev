import type Phaser from 'phaser';
import { CATALOGO, ROTACOES, retanguloDe, type Objeto, type Rotacao } from '../regras/construcao';
import type { Retangulo, Vetor } from '../regras/geometria';
import { Contorno } from './contorno';

/** Quadros de src/assets/kit-basico.png, um por rotação, na ordem de ROTACOES. */
export const QUADRO_KIT = { largura: 128, altura: 144 };
/** Borda de baixo da área ocupada dentro do quadro. */
const BASE = 140;
/** Quadros de src/assets/kit-trabalhando.png em cada linha, uma por rotação. */
const COLUNAS_TRABALHANDO = 12;
const DURACAO_VOLTA = 150;

/** Desenho dos objetos da partida e do contorno do que está selecionado. */
export class Moveis {
  private readonly sprites = new Map<number, Phaser.GameObjects.Sprite>();
  private readonly contorno: Contorno;
  private readonly contornoTrabalhando: Contorno;
  /** Onde há desenho em cada quadro, em pixels a partir da base central. */
  private readonly desenho: Record<Rotacao, Retangulo>;
  /** Até onde sobe o desenho com alguém trabalhando, com o balão de quem pensa, na mesma medida. */
  private readonly topoTrabalhando: Record<Rotacao, number>;

  constructor(private readonly cena: Phaser.Scene) {
    this.contorno = new Contorno(cena, 'kit-basico', QUADRO_KIT, BASE / QUADRO_KIT.altura);
    this.contornoTrabalhando = new Contorno(cena, 'kit-trabalhando', QUADRO_KIT, BASE / QUADRO_KIT.altura);
    this.topoTrabalhando = Object.fromEntries(ROTACOES.map((rotacao, i) => {
      const daLinha = this.contornoTrabalhando.caixas.slice(i * COLUNAS_TRABALHANDO, (i + 1) * COLUNAS_TRABALHANDO);
      return [rotacao, Math.min(...daLinha.map(({ y }) => y)) - BASE];
    })) as Record<Rotacao, number>;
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
        .setTexture('kit-basico', ROTACOES.indexOf(desenhado.rotacao))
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
    const sprite = (o && this.sprites.get(o.id)) ?? null;
    const comAlguem = sprite?.texture.key === 'kit-trabalhando';
    this.contorno.mostrar(comAlguem ? null : sprite, espessura);
    this.contornoTrabalhando.mostrar(comAlguem ? sprite : null, espessura);
  }

  /**
   * Troca o desenho do computador pelo de alguém trabalhando nele, na `coluna` do
   * gesto, ou o devolve ao normal, com nulo. Devolve o canto do quadro, no mundo.
   */
  trabalhando(o: Objeto, coluna: number | null): Vetor & { profundidade: number } {
    const linha = ROTACOES.indexOf(o.rotacao);
    const sprite = this.sprites.get(o.id);
    if (coluna === null) sprite?.setTexture('kit-basico', linha);
    else sprite?.setTexture('kit-trabalhando', linha * COLUNAS_TRABALHANDO + coluna);
    const { x, y } = ancora(o);
    return { x: x - QUADRO_KIT.largura / 2, y: y - BASE, profundidade: profundidade(o) };
  }

  /** Onde o computador e quem trabalha nele aparecem, em pixels do mundo, para nada cobrir o rosto nem o balão. */
  areaComAlguem(o: Objeto): Retangulo {
    const area = this.area(o);
    const topo = Math.min(area.y, ancora(o).y + this.topoTrabalhando[o.rotacao]);
    return { ...area, y: topo, altura: area.y + area.altura - topo };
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
