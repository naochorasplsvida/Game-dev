import {
  ALTURA_PAREDE_FUNDO, ESPESSURA_PAREDE, areaPiso, areaTotal, type Garagem,
} from '../regras/garagem';

export const PECAS = [
  'piso', 'parede', 'topo', 'portao', 'janela', 'ferramentas', 'quadro-luz', 'mancha',
] as const;
export type Peca = (typeof PECAS)[number];

const PLACA = 64;

/**
 * Monta a garagem em um único canvas a partir das peças, em qualquer tamanho.
 * Uma imagem só evita emendas entre as peças quando o zoom não é inteiro.
 */
export function desenharGaragem(
  ctx: CanvasRenderingContext2D,
  g: Garagem,
  imagem: (peca: Peca) => CanvasImageSource,
): void {
  const { largura, altura } = areaPiso(g);
  const total = areaTotal(g);
  const e = ESPESSURA_PAREDE;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(-total.x, -total.y); // daqui em diante valem as coordenadas do mundo

  const ladrilhar = (peca: Peca, x: number, y: number, l: number, a: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = ctx.createPattern(imagem(peca), 'repeat')!;
    ctx.fillRect(0, 0, l, a);
    ctx.restore();
  };

  // Paredes vistas de cima e a face da parede do fundo.
  ladrilhar('topo', total.x, total.y, total.largura, total.altura);
  ladrilhar('parede', 0, -ALTURA_PAREDE_FUNDO, largura, ALTURA_PAREDE_FUNDO);

  // Piso de concreto, com uma ou outra placa gasta.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, largura, altura);
  ctx.clip();
  for (let y = 0, linha = 0; y < altura; y += PLACA, linha++) {
    for (let x = 0, coluna = 0; x < largura; x += PLACA, coluna++) {
      const sorteio = Math.abs(Math.sin(coluna * 12.9898 + linha * 78.233) * 43758.5453) % 1;
      const variante = sorteio < 0.08 ? 1 : sorteio < 0.18 ? 2 : 0;
      ctx.drawImage(imagem('piso'), variante * PLACA, 0, PLACA, PLACA, x, y, PLACA, PLACA);
    }
  }
  ctx.restore();

  // Vaga pintada no chão, em frente ao portão.
  const meio = Math.round(largura / 2);
  const fimVaga = Math.round(altura * 0.62);
  for (const x of [meio - 82, meio + 78]) {
    for (let y = 14; y < fimVaga; y += 2) {
      const gasto = (y * 13 + x * 5) % 23;
      ctx.fillStyle = gasto < 4 ? 'rgba(222,184,92,.25)' : 'rgba(222,184,92,.75)';
      ctx.fillRect(x, y, gasto === 9 ? 3 : 4, 2);
    }
  }
  ctx.drawImage(imagem('mancha'), meio - 28, 96); // sob o motor do carro, e só aparece quando ele sai

  // Claridade da janela, desenhada linha a linha para manter os pixels inteiros.
  const xJanela = largura - 112;
  ctx.fillStyle = 'rgba(255,240,200,.16)';
  for (let y = 0; y < 72; y++) {
    const desvio = Math.floor(y / 2);
    ctx.fillRect(xJanela - 6 - desvio, 26 + y, 28, 1);
    ctx.fillRect(xJanela + 26 - desvio, 26 + y, 28, 1);
  }

  // Sombra das paredes no piso.
  ctx.fillStyle = 'rgba(36,27,46,.16)';
  for (const s of [4, 10]) {
    ctx.fillRect(0, 0, largura, s);
    ctx.fillRect(0, s, s / 2, altura - s);
  }

  // Itens presos à parede do fundo.
  ctx.drawImage(imagem('portao'), meio - 80, -72);
  ctx.drawImage(imagem('ferramentas'), 24, -72);
  ctx.drawImage(imagem('quadro-luz'), 118, -80);
  ctx.drawImage(imagem('janela'), xJanela, -74);

  // Quinas das paredes: luz do lado de fora, escuro na borda do piso.
  ctx.fillStyle = '#5f5070';
  ctx.fillRect(total.x, total.y, total.largura, 1);
  ctx.fillRect(total.x, total.y, 1, total.altura);
  ctx.fillStyle = '#241b2e';
  ctx.fillRect(-1, -ALTURA_PAREDE_FUNDO, 1, altura + ALTURA_PAREDE_FUNDO + 1);
  ctx.fillRect(largura, -ALTURA_PAREDE_FUNDO, 1, altura + ALTURA_PAREDE_FUNDO + 1);
  ctx.fillRect(0, -ALTURA_PAREDE_FUNDO - 1, largura, 1);
  ctx.fillRect(0, altura, largura, 1);
  ctx.fillRect(total.x, altura + e - 1, total.largura, 1);
  ctx.fillRect(total.x + total.largura - 1, total.y, 1, total.altura);
  ctx.restore();
}
