import type Phaser from 'phaser';
import type { Retangulo } from '../regras/geometria';

const VIZINHOS = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
] as const;

type Desenho = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

/** Contorno do que está selecionado, feito com cópias da silhueta atrás do desenho. */
export class Contorno {
  /** Onde há desenho em cada quadro, em pixels do quadro, linha a linha. */
  readonly caixas: readonly Retangulo[];
  private readonly imagens: Phaser.GameObjects.Image[];

  /** `quadro` é o tamanho de cada um dos quadros da textura. */
  constructor(
    cena: Phaser.Scene,
    textura: string,
    quadro: { largura: number; altura: number },
    origemY: number,
  ) {
    const silhueta = `${textura}-silhueta`;
    this.caixas = criarSilhueta(cena, textura, silhueta, quadro);
    this.imagens = [0x241b2e, 0xf7efe2].flatMap((cor) =>
      VIZINHOS.map(() =>
        cena.add.image(0, 0, silhueta).setOrigin(0.5, origemY).setTint(cor).setVisible(false),
      ),
    );
  }

  /** `espessura` é a de cada uma das duas linhas, em pixels do mundo. Nulo esconde. */
  mostrar(desenho: Desenho | null, espessura: number): void {
    this.imagens.forEach((imagem, i) => {
      imagem.setVisible(desenho !== null);
      if (!desenho) return;
      const [dx, dy] = VIZINHOS[i % VIZINHOS.length]!;
      const distancia = espessura * (i < VIZINHOS.length ? 2 : 1);
      // A textura de um quadro só chama o dele de "__BASE"; na silhueta, ele é o zero.
      imagem
        .setFrame(desenho.frame.name === '__BASE' ? 0 : desenho.frame.name)
        .setPosition(desenho.x + dx * distancia, desenho.y + dy * distancia)
        .setDepth(desenho.depth - 0.1);
    });
  }
}

/** Versão branca e sem a sombra do chão, que serve de contorno e de medida do desenho. */
function criarSilhueta(
  { textures }: Phaser.Scene,
  textura: string,
  silhueta: string,
  { largura, altura }: { largura: number; altura: number },
): Retangulo[] {
  const fonte = textures.get(textura).getSourceImage() as HTMLImageElement;
  if (textures.exists(silhueta)) textures.remove(silhueta);
  const nova = textures.createCanvas(silhueta, fonte.width, fonte.height)!;
  const ctx = nova.getContext();
  ctx.drawImage(fonte, 0, 0);
  const imagem = ctx.getImageData(0, 0, fonte.width, fonte.height);
  const colunas = Math.floor(fonte.width / largura);
  const linhas = Math.floor(fonte.height / altura);
  const caixas = Array.from({ length: colunas * linhas }, (_, i) => {
    const esquerda = (i % colunas) * largura;
    const topo = Math.floor(i / colunas) * altura;
    nova.add(i, 0, esquerda, topo, largura, altura);
    let [x0, y0, x1, y1] = [largura, altura, 0, 0];
    for (let y = 0; y < altura; y++) {
      for (let x = 0; x < largura; x++) {
        const p = ((topo + y) * fonte.width + esquerda + x) * 4;
        const cheio = imagem.data[p + 3]! > 200;
        imagem.data.fill(cheio ? 255 : 0, p, p + 4);
        if (!cheio) continue;
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
      }
    }
    return { x: x0, y: y0, largura: x1 - x0, altura: y1 - y0 };
  });
  ctx.putImageData(imagem, 0, 0);
  nova.refresh();
  return caixas;
}
