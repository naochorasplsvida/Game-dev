import type Phaser from 'phaser';
import { CATALOGO, ROTACOES, retanguloDe, type Objeto, type Rotacao } from '../regras/construcao';
import type { Retangulo, Vetor } from '../regras/geometria';

/** Quadros de src/assets/kit-basico.png, um por rotação, na ordem de ROTACOES. */
export const QUADRO_KIT = { largura: 128, altura: 144 };
/** Borda de baixo da área ocupada dentro do quadro. */
const BASE = 140;
const SILHUETA = 'kit-silhueta';
const DURACAO_VOLTA = 150;

const VIZINHOS = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
] as const;

/** Desenho dos objetos da partida e do contorno do que está selecionado. */
export class Moveis {
  private readonly sprites = new Map<number, Phaser.GameObjects.Sprite>();
  private readonly contorno: Phaser.GameObjects.Image[];
  /** Onde há desenho em cada quadro, em pixels a partir da base central. */
  private readonly desenho: Record<Rotacao, Retangulo>;

  constructor(private readonly cena: Phaser.Scene) {
    this.desenho = this.criarSilhueta();
    this.contorno = [0x241b2e, 0xf7efe2].flatMap((cor) =>
      VIZINHOS.map(() =>
        cena.add.image(0, 0, SILHUETA).setOrigin(0.5, BASE / QUADRO_KIT.altura).setTint(cor).setVisible(false),
      ),
    );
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
    this.contorno.forEach((imagem, i) => {
      imagem.setVisible(Boolean(sprite));
      if (!sprite) return;
      const [dx, dy] = VIZINHOS[i % VIZINHOS.length]!;
      const distancia = espessura * (i < VIZINHOS.length ? 2 : 1);
      imagem
        .setFrame(sprite.frame.name)
        .setPosition(sprite.x + dx * distancia, sprite.y + dy * distancia)
        .setDepth(sprite.depth - 0.1);
    });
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

  /** Versão branca e sem a sombra do chão, que serve de contorno e de medida do desenho. */
  private criarSilhueta(): Record<Rotacao, Retangulo> {
    const { largura, altura } = QUADRO_KIT;
    const { textures } = this.cena;
    if (textures.exists(SILHUETA)) textures.remove(SILHUETA);
    const textura = textures.createCanvas(SILHUETA, largura * ROTACOES.length, altura)!;
    const ctx = textura.getContext();
    ctx.drawImage(textures.get('kit-basico').getSourceImage() as HTMLImageElement, 0, 0);
    const imagem = ctx.getImageData(0, 0, largura * ROTACOES.length, altura);
    const caixas = ROTACOES.map((rotacao, i) => {
      textura.add(i, 0, i * largura, 0, largura, altura);
      let [x0, y0, x1, y1] = [largura, altura, 0, 0];
      for (let y = 0; y < altura; y++) {
        for (let x = 0; x < largura; x++) {
          const p = (y * largura * ROTACOES.length + i * largura + x) * 4;
          const cheio = imagem.data[p + 3]! > 200;
          imagem.data.fill(cheio ? 255 : 0, p, p + 4);
          if (!cheio) continue;
          [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
        }
      }
      return [rotacao, { x: x0 - largura / 2, y: y0 - BASE, largura: x1 - x0, altura: y1 - y0 }];
    });
    ctx.putImageData(imagem, 0, 0);
    textura.refresh();
    return Object.fromEntries(caixas) as Record<Rotacao, Retangulo>;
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
