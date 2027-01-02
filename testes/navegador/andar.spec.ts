import type { Page } from '@playwright/test';
import type { Rotacao } from '../../src/regras/construcao';
import type { Andar } from '../../src/garagem/andar';
import { aceito, dedos, estado, expect, preparar, seguidos, semProtecao, semQuadros, tempoDeJogo, test, toqueRapido } from './apoio';

declare global {
  interface Window {
    __antiga: Andar;
  }
}

type Ponto = { x: number; y: number };
type Kit = [coluna: number, linha: number, rotacao: Rotacao];

/** Recomeça com outros móveis e com o personagem em outro lugar. */
const recomecar = (page: Page, kits?: Kit[], personagem?: Ponto) =>
  page.evaluate(async ({ kits, personagem }) => {
    const { cena } = window.__jogo;
    const antiga = cena.andar;
    window.__antiga = antiga;
    const { partida } = cena;
    cena.scene.restart({
      partida: {
        ...partida,
        personagem: { ...partida.personagem, ...personagem },
        // Os kits destes testes ficam no meio do piso, no lugar do carro.
        garagem: { ...partida.garagem, carro: kits ? null : partida.garagem.carro },
        objetos: kits?.map(([coluna, linha, rotacao], i) => ({ id: i + 1, tipo: 'kit-basico', coluna, linha, rotacao }))
          ?? partida.objetos,
      },
    });
    while (cena.andar === antiga) await new Promise(requestAnimationFrame);
  }, { kits, personagem });

/** Quatro kits empilhados, que separam o piso em esquerda e direita. */
const MURO: Kit[] = [[7, 0, 'leste'], [7, 3, 'leste'], [7, 6, 'sul'], [7, 8, 'sul']];

const modo = (page: Page) => page.evaluate(() => window.__jogo.cena.andar.modo.estado.tipo);
const pes = async (page: Page) => {
  const { x, y } = await estado(page);
  return { x, y };
};

/** Ponto do mundo na tela, em pixels CSS. */
const naTela = (page: Page, { x, y }: Ponto) =>
  page.evaluate(({ x, y }) => {
    const r = window.__jogo.cena.camera.paraTela({ x, y, largura: 0, altura: 0 });
    const d = Math.min(devicePixelRatio, 3);
    return { x: r.x / d, y: r.y / d };
  }, { x, y });

async function tocar(page: Page, mundo: Ponto, comDedo: boolean) {
  const p = await naTela(page, mundo);
  if (comDedo) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

const botao = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true });

/** Um lugar visível fora da garagem: abaixo dela na tela em pé, ao lado na deitada. */
const foraDaGaragem = (page: Page): Ponto => {
  const { width, height } = page.viewportSize()!;
  return width > height ? { x: -60, y: 100 } : { x: 256, y: 430 };
};

/**
 * Roda o jogo até a caminhada acabar, em quadros curtos e sem esperar o relógio.
 * O primeiro teste e os de interrupção andam em tempo real.
 */
async function ateChegar(page: Page) {
  await page.evaluate(() => {
    const { cena } = window.__jogo;
    for (let i = 0; i < 2000 && cena.andar.modo.estado.tipo === 'andando'; i++) cena.update(0, 1000 / 60);
  });
  expect(await modo(page)).toBe('livre');
}

/** Escolhe um ponto e começa a andar até ele. */
async function andarAte(page: Page, mundo: Ponto, comDedo: boolean) {
  await tocar(page, mundo, comDedo);
  await botao(page, 'Andar até').click();
  await expect(botao(page, 'Parar')).toBeVisible();
}

/** Vai ao computador, como quem aceitou ou continua um trabalho. */
const irAoComputador = (page: Page) => page.evaluate(() => window.__jogo.cena.andar.irAoComputador(1));

/** Nada de "Andar até" na tela nem no piso. */
async function semRastro(page: Page) {
  expect(await modo(page)).toBe('livre');
  await expect(page.locator('.contextual')).toBeHidden();
  await expect(page.locator('.parar')).toBeHidden();
  await tempoDeJogo(page, 20);
  const desenhado = await page.evaluate(() =>
    window.__jogo.cena.children.list.filter((o) => {
      if (o.type === 'Graphics') return (o as Phaser.GameObjects.Graphics).commandBuffer.length > 0;
      return o.type === 'Image' && (o as Phaser.GameObjects.Image).texture.key === 'kit-basico-silhueta'
        && (o as Phaser.GameObjects.Image).visible;
    }).length,
  );
  expect(desenhado).toBe(0);
}

async function continuaParado(page: Page) {
  const antes = await pes(page);
  await tempoDeJogo(page, 250);
  expect(await pes(page)).toEqual(antes);
}

test('no piso, contorna o kit e para exatamente na marca', async ({ jogo, hasTouch }) => {
  await recomecar(jogo, [[7, 4, 'sul']], { x: 272, y: 100 });
  const { vista } = await estado(jogo);
  await tocar(jogo, { x: 272, y: 250 }, hasTouch);
  await expect(botao(jogo, 'Andar até')).toBeFocused();
  await expect(jogo.locator('.dica')).toBeHidden();
  await continuaParado(jogo); // só anda depois da escolha
  const marca = await jogo.evaluate(() => {
    const e = window.__jogo.cena.andar.modo.estado;
    return e.tipo === 'destino' ? e.ponto : null;
  });
  expect(Math.hypot(marca!.x - 272, marca!.y - 250)).toBeLessThan(1);

  await jogo.evaluate(() => {
    const { cena } = window.__jogo;
    cena.events.on('postupdate', () => {
      const desvio = Math.abs(cena.personagem.posicao.x - 272);
      document.body.dataset.desvio = String(Math.max(desvio, Number(document.body.dataset.desvio ?? 0)));
    });
  });
  await botao(jogo, 'Andar até').click();
  await expect(jogo.locator('.contextual')).toBeHidden();
  await expect(jogo.locator('.anuncio')).toHaveText('Andando.');
  await expect.poll(() => modo(jogo)).toBe('livre');
  expect(await pes(jogo)).toEqual(marca);
  // A mesa vai de x = 224 a 320, e o corpo tem 18 de largura.
  expect(Number(await jogo.locator('body').getAttribute('data-desvio'))).toBeGreaterThanOrEqual(48 + 9);
  await expect(jogo.locator('.anuncio')).toHaveText('Chegou.');
  await semRastro(jogo);
  expect((await estado(jogo)).animacao).toContain('parado');
  expect((await estado(jogo)).vista).toEqual(vista);
});

test('no computador, para ao lado da cadeira, nas quatro rotações', async ({ jogo, hasTouch }) => {
  const casos: [Rotacao, Ponto, Ponto, string][] = [
    ['sul', { x: 250, y: 176 }, { x: 350, y: 120 }, 'leste'],
    ['oeste', { x: 239, y: 194 }, { x: 272, y: 240 }, 'norte'],
    ['norte', { x: 250, y: 144 }, { x: 350, y: 180 }, 'leste'],
    ['leste', { x: 273, y: 194 }, { x: 240, y: 240 }, 'norte'],
  ];
  for (const [rotacao, lugar, inicio, direcao] of casos) {
    await recomecar(jogo, [[7, 4, rotacao]], inicio);
    await tocar(jogo, { x: rotacao === 'oeste' ? 280 : 236, y: 172 }, hasTouch); // as opções abrem ao tocar em qualquer parte
    await expect(botao(jogo, 'Trabalhos rápidos')).toBeVisible();
    await irAoComputador(jogo);
    await ateChegar(jogo);
    expect(await pes(jogo), rotacao).toEqual(lugar);
    await expect.poll(async () => (await estado(jogo)).direcao).toBe(direcao);
    await semRastro(jogo);
  }
  // O foco volta ao móvel, mas o anel só aparece para quem usa o teclado.
  const kit = jogo.locator('.movel');
  await expect(kit).toBeFocused();
  await expect(kit).toHaveCSS('outline-style', 'none');
  await jogo.keyboard.press('Enter');
  await expect(botao(jogo, 'Trabalhos rápidos')).toHaveCSS('outline-style', 'solid');
});

test('arrastar e dar zoom não abrem a HUD nem param a caminhada', async ({ jogo, hasTouch }) => {
  const toque = hasTouch ? await dedos(jogo) : null;
  const mexerNaCamera = async (mundo: Ponto) => {
    const { vista } = await estado(jogo);
    const p = await naTela(jogo, mundo);
    if (toque) {
      await toque('touchStart', [{ ...p, id: 1 }]);
      await toque('touchMove', [{ x: p.x + 20, y: p.y, id: 1 }]);
      await toque('touchStart', [{ x: p.x + 20, y: p.y, id: 1 }, { x: p.x + 80, y: p.y, id: 2 }]);
      await toque('touchMove', [{ x: p.x + 20, y: p.y, id: 1 }, { x: p.x + 90, y: p.y, id: 2 }]);
      await toque('touchEnd', []);
    } else {
      await jogo.mouse.move(p.x, p.y);
      await jogo.mouse.down();
      await jogo.mouse.move(p.x + 30, p.y, { steps: 2 });
      await jogo.mouse.up();
      await jogo.mouse.wheel(0, -100);
    }
    await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeGreaterThan(vista.zoom * 1.05);
    if (!toque) await tempoDeJogo(jogo, 400); // o zoom da roda é suave
  };
  const inicial = (await estado(jogo)).vista;
  for (const inicio of [{ x: 80, y: 40 }, { x: 256, y: 150 }]) await mexerNaCamera(inicio); // kit e personagem
  expect(await modo(jogo)).toBe('livre');

  await recomecar(jogo, undefined, { x: 500, y: 20 }); // longe, para dar tempo de mexer na câmera
  expect((await estado(jogo)).vista).toEqual(inicial);
  await tocar(jogo, { x: 40, y: 280 }, hasTouch);
  await mexerNaCamera({ x: 200, y: 100 });
  expect(await modo(jogo)).toBe('destino');
  await botao(jogo, 'Andar até').click();
  await mexerNaCamera({ x: 200, y: 100 });
  expect(await modo(jogo)).toBe('andando');
  await ateChegar(jogo);
  await expect(jogo.locator('.anuncio')).toHaveText('Chegou.');
});

test('cada forma de cancelar e de parar', async ({ jogo, hasTouch }) => {
  const longe = { x: 490, y: 300 };
  const direito = () => jogo.mouse.click(600, 300, { button: 'right' });
  const esc = () => jogo.keyboard.press('Escape');
  const clicar = (nome: string) => () => botao(jogo, nome).click();
  const fora = () => tocar(jogo, foraDaGaragem(jogo), hasTouch);

  for (const cancelar of hasTouch ? [clicar('Sair'), fora] : [clicar('Sair'), esc, direito, fora]) {
    await tocar(jogo, longe, hasTouch);
    await expect(botao(jogo, 'Andar até')).toBeVisible();
    await cancelar();
    await semRastro(jogo);
  }
  expect(await pes(jogo)).toEqual({ x: 256, y: 240 });

  for (const parar of hasTouch ? [clicar('Parar')] : [clicar('Parar'), esc, direito]) {
    const { x } = await pes(jogo);
    await andarAte(jogo, longe, hasTouch);
    await expect.poll(async () => (await pes(jogo)).x).toBeGreaterThan(x + 5);
    await fora(); // andando, tocar fora não muda nada
    expect(await modo(jogo)).toBe('andando');
    await parar();
    await expect(jogo.locator('.anuncio')).toHaveText('Parou.');
    await semRastro(jogo);
    await continuaParado(jogo);
  }

  // O comando do jogador vale na hora, e a caminhada não volta.
  await recomecar(jogo, undefined, { x: 256, y: 240 });
  await andarAte(jogo, longe, hasTouch);
  await expect.poll(async () => (await pes(jogo)).x).toBeGreaterThan(260);
  const soltar = hasTouch ? await direcional(jogo) : () => jogo.keyboard.up('KeyA');
  if (!hasTouch) await jogo.keyboard.down('KeyA');
  await expect.poll(async () => (await pes(jogo)).x).toBeLessThan(255);
  if (hasTouch) await tocarNoPiso(jogo); // com o direcional em uso, não abre a HUD
  await semRastro(jogo);
  await soltar();
  await tempoDeJogo(jogo, 50);
  await continuaParado(jogo);
});

/** Segura o direcional para a esquerda e devolve como soltá-lo. */
async function direcional(page: Page) {
  const b = (await page.locator('.joystick').boundingBox())!;
  const toque = await dedos(page);
  await toque('touchStart', [{ x: b.x + 10, y: b.y + b.height / 2, id: 1 }]);
  return () => toque('touchEnd', []);
}

async function tocarNoPiso(page: Page) {
  const p = await naTela(page, { x: 400, y: 200 });
  const { largura, altura } = await page.evaluate(() => ({ largura: innerWidth, altura: innerHeight }));
  expect(p.x < largura && p.y < altura).toBe(true);
  const d = await page.evaluate(() => Math.min(devicePixelRatio, 3));
  // Direto na câmera: o Playwright não toca com um dedo enquanto outro segura.
  await page.evaluate((ponto) => window.__jogo.cena.camera.gestos.aoTocar!(ponto, { comeco: performance.now(), fim: performance.now(), comMouse: false }), { x: p.x * d, y: p.y * d });
}

test('tocar em outro ponto no meio do caminho para e pergunta de novo', async ({ jogo, hasTouch }) => {
  await andarAte(jogo, { x: 480, y: 300 }, hasTouch);
  await expect.poll(async () => (await pes(jogo)).x).toBeGreaterThan(262);
  await tocar(jogo, { x: 100, y: 120 }, hasTouch); // longe de onde estava Andar até
  await expect.poll(() => modo(jogo)).toBe('destino');
  await expect(botao(jogo, 'Parar')).toBeHidden();
  await continuaParado(jogo);
  await botao(jogo, 'Andar até').click();
  await ateChegar(jogo);
  expect((await pes(jogo)).x).toBeCloseTo(100, 0);
  expect((await pes(jogo)).y).toBeCloseTo(120, 0);
});

test('entrar na construção e recomeçar no meio da caminhada não deixam nada para trás', async ({ jogo, hasTouch }) => {
  await andarAte(jogo, { x: 480, y: 300 }, hasTouch);
  await jogo.keyboard.press('b');
  expect(await modo(jogo)).toBe('livre');
  await expect(botao(jogo, 'Parar')).toBeHidden();
  await botao(jogo, 'Sair da construção').click();
  await semRastro(jogo);
  await continuaParado(jogo);

  await irAoComputador(jogo); // para haver contorno
  await expect.poll(async () => (await pes(jogo)).x).toBeLessThan(250);
  await recomecar(jogo);
  await semRastro(jogo);
  await continuaParado(jogo);

  // A cena anterior ficou no meio da caminhada, mas não responde mais às teclas.
  await andarAte(jogo, { x: 480, y: 300 }, hasTouch);
  await jogo.keyboard.press('Escape');
  await semRastro(jogo);
  expect(await jogo.evaluate(() => window.__antiga.modo.estado.tipo)).toBe('andando');
});

test('sem caminho, avisa e não anda', async ({ jogo, hasTouch }) => {
  if (hasTouch) await jogo.setViewportSize({ width: 320, height: 568 });
  await recomecar(jogo, MURO, { x: 100, y: 160 });
  await tocar(jogo, { x: 450, y: 160 }, hasTouch);
  const hud = jogo.locator('.contextual');
  await expect(hud).toContainText('Não há caminho até aqui');
  await expect(botao(jogo, 'Andar até')).toHaveCount(0);
  await expect(botao(jogo, 'Sair')).toBeFocused();
  await expect(jogo.locator('.anuncio')).toHaveText('Não há caminho até aqui.');
  await tempoDeJogo(jogo, 50);
  const caixa = (await hud.boundingBox())!;
  expect(caixa.x).toBeGreaterThanOrEqual(12);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(jogo.viewportSize()!.width - 12);
  await continuaParado(jogo);
  await botao(jogo, 'Sair').click();
  await semRastro(jogo);

  // Um muro que aparece no meio do caminho também encerra a caminhada, com o aviso.
  await recomecar(jogo, [], { x: 180, y: 48 });
  await andarAte(jogo, { x: 450, y: 48 }, hasTouch);
  await jogo.evaluate((kits) => {
    const { cena } = window.__jogo;
    cena.partida.objetos = kits.map(([coluna, linha, rotacao], i) => ({ id: i + 1, tipo: 'kit-basico', coluna, linha, rotacao }));
    Object.assign(cena, { obstaculos: [{ x: 224, y: -64, largura: 38, altura: 400 }] });
  }, MURO);
  await expect(hud).toContainText('Não há caminho até aqui');
  expect((await pes(jogo)).x).toBe(224 - 9);
});

test('a HUD do destino cabe na tela sem cobrir a interface, em vários tamanhos', async ({ jogo, hasTouch }, info) => {
  test.skip(info.project.name === 'celular-deitado', 'o projeto celular já percorre as telas deitadas');
  const tamanhos = hasTouch
    ? [[320, 568], [390, 844], [568, 320], [844, 390]]
    : [[1366, 650], [1280, 720]];
  const problemas: string[] = [];
  for (const [width, height] of tamanhos) {
    await jogo.setViewportSize({ width: width!, height: height! });
    await expect.poll(() => jogo.evaluate(() => window.__jogo.cena.scale.displaySize.width)).toBeCloseTo(width!, 0);
    for (const rotacao of ['sul', 'oeste', 'norte', 'leste'] as const) {
      await recomecar(jogo, [[7, 4, rotacao]], { x: 100, y: 160 });
      problemas.push(...await jogo.evaluate((nome) => {
        const { cena } = window.__jogo;
        const d = Math.min(devicePixelRatio, 3);
        const caixas = (seletor: string) =>
          [...document.querySelectorAll(seletor)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
        const toca = (a: DOMRect, b: DOMRect) =>
          a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const erros: string[] = [];
        const { zoom } = cena.camera.vista;
        for (const escala of [1, 0.75, 2]) {
          for (const [x, y] of [[256, 40], [9, 4], [503, 4], [9, 316], [503, 316], [272, 170]] as const) {
            // Com zoom, a câmera vai até o ponto, como o jogador faria para tocar nele.
            Object.assign(cena.camera.vista, { zoom: zoom * escala });
            if (escala === 2) Object.assign(cena.camera.vista, { x, y });
            const p = cena.camera.paraTela({ x, y, largura: 0, altura: 0 });
            cena.camera.gestos.aoTocar!(p, { comeco: performance.now(), fim: performance.now(), comMouse: false });
            cena.andar.desenhar(0); // posiciona a HUD sem esperar o quadro
            const [hud] = caixas('.contextual:not(.longe)');
            const onde = `${nome}, zoom ${escala}, ponto ${x},${y}`;
            if (!hud) { erros.push(`${onde}: sem HUD`); continue; }
            if (hud.left < 12 || hud.top < 12 || hud.right > innerWidth - 12 || hud.bottom > innerHeight - 12) erros.push(`${onde}: cortada`);
            if (caixas('.dinheiro, .semana, .abrir-menu, .construir, .camera, .joystick').some((r) => toca(hud, r))) erros.push(`${onde}: cobre a interface`);
            const [px, py] = [p.x / d, p.y / d];
            // Na menor tela deitada, as opções do computador só cabem por cima dele.
            if (cena.andar.contornado && innerHeight === 320) continue;
            if (escala !== 2 && px > hud.left && px < hud.right && py > hud.top && py < hud.bottom) erros.push(`${onde}: cobre a marca`);
          }
        }
        return erros;
      }, `${width} x ${height}, ${rotacao}`));
    }
  }
  expect(problemas).toEqual([]);
});

/** Dois cliques ou toques seguidos no mesmo botão. */
async function duasVezes(page: Page, nome: string, comDedo: boolean) {
  await botao(page, nome).click({ trial: true }); // espera aparecer e parar no lugar
  const b = (await botao(page, nome).boundingBox())!;
  const p = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await seguidos(page, comDedo, p, p);
}

/** Para onde o personagem vai ou iria. */
const destino = (page: Page) =>
  page.evaluate(() => {
    const e = window.__jogo.cena.andar.modo.estado;
    return 'ponto' in e ? e.ponto : null;
  });

test('dois toques no chão levam direto até lá, mesmo durante a caminhada', async ({ jogo, hasTouch }) => {
  // O dedo raramente cai duas vezes no mesmo lugar.
  const desvio = hasTouch ? { x: 18, y: -16 } : { x: 3, y: 2 };
  const duplo = async (mundo: Ponto, vezes = 2) => {
    const p = await naTela(jogo, mundo);
    await seguidos(jogo, hasTouch, p, { x: p.x + desvio.x, y: p.y + desvio.y }, ...Array(vezes - 2).fill(p));
  };
  const vaiPara = async ({ x, y }: Ponto) => {
    expect(await modo(jogo)).toBe('andando');
    const ponto = (await destino(jogo))!;
    expect(Math.hypot(ponto.x - x, ponto.y - y)).toBeLessThan(2);
    await expect(jogo.locator('.contextual')).toBeHidden();
    await expect(botao(jogo, 'Parar')).toBeVisible();
  };

  await recomecar(jogo, undefined, { x: 60, y: 280 });
  await duplo({ x: 256, y: 306 }); // no computador, é onde o botão Parar vai surgir
  await vaiPara({ x: 256, y: 306 });
  await duplo({ x: 480, y: 80 }, 3); // o terceiro toque não para o personagem
  await vaiPara({ x: 480, y: 80 });
  await ateChegar(jogo);
  expect((await pes(jogo)).x).toBeCloseTo(480, 0);

  await duplo({ x: 80, y: 20 }); // no móvel, só abre as opções
  expect(await modo(jogo)).toBe('destino');
  await expect(botao(jogo, 'Trabalhos rápidos')).toBeVisible();

  await recomecar(jogo, MURO, { x: 100, y: 160 });
  await duplo({ x: 420, y: 160 });
  expect(await modo(jogo)).toBe('destino');
  await expect(botao(jogo, 'Sair')).toBeVisible();
  expect(await jogo.evaluate(() => visualViewport!.scale)).toBe(1);
});

test('o segundo toque vale mesmo sobre a HUD que o primeiro abriu', async ({ jogo, hasTouch }) => {
  const p = await naTela(jogo, { x: 420, y: 250 });
  const toque = await toqueRapido(jogo, hasTouch);
  await semQuadros(jogo, async () => {
    await toque(p);
    const debaixo = await jogo.evaluate(({ x, y }) => {
      const hud = document.querySelector<HTMLElement>('.contextual')!;
      hud.style.translate = '0px 0px';
      const r = [...hud.querySelectorAll('button')].at(-1)!.getBoundingClientRect();
      hud.style.translate = `${x - r.x - r.width / 2}px ${y - r.y - r.height / 2}px`;
      return document.elementFromPoint(x, y)!.closest('button')?.textContent;
    }, p);
    expect(debaixo).toBe('Sair');
    await toque(p, 2);
  });
  expect(await modo(jogo)).toBe('andando');
});

test('toques distantes, lentos ou com a câmera arrastada no meio não valem por um duplo', async ({ jogo, hasTouch }) => {
  const p = await naTela(jogo, { x: 380, y: 250 });
  const longe = { x: p.x - (hasTouch ? 40 : 12), y: p.y };
  await seguidos(jogo, hasTouch, p, longe);
  expect(await modo(jogo)).toBe('destino');
  const { x, y } = (await destino(jogo))!;
  const novo = await naTela(jogo, { x, y });
  expect(Math.hypot(novo.x - longe.x, novo.y - longe.y)).toBeLessThan(2);

  const toque = await toqueRapido(jogo, hasTouch);
  await toque(p);
  await jogo.waitForTimeout(600);
  await toque(p);
  expect(await modo(jogo)).toBe('destino');

  await jogo.waitForTimeout(600);
  await semQuadros(jogo, async () => {
    await toque(p);
    await jogo.evaluate(() => window.__jogo.cena.camera.deslocar(120, 0));
    await toque(p, 2);
  });
  expect(await modo(jogo)).toBe('destino');
});

test('tocar em Parar quando o personagem acaba de chegar não abre outro destino', async ({ jogo, hasTouch }) => {
  await botao(jogo, 'Aproximar').click();
  await botao(jogo, 'Aproximar').click();
  await tempoDeJogo(jogo, 600);
  const toque = await toqueRapido(jogo, hasTouch);
  await tocar(jogo, { x: 330, y: 200 }, hasTouch);
  await botao(jogo, 'Andar até').click({ trial: true });
  let p!: Ponto;
  await semQuadros(jogo, async () => {
    await botao(jogo, 'Andar até').click();
    const b = (await botao(jogo, 'Parar').boundingBox())!;
    p = { x: b.x + b.width / 2 + 40, y: b.y + b.height / 2 }; // perto da ponta do botão
    await ateChegar(jogo);
    await toque(p);
  });
  expect(await modo(jogo)).toBe('livre');
  await jogo.waitForTimeout(450);
  await toque(p); // depois, volta a ser só o chão
  // No celular em pé, o botão fica fora da garagem.
  if (jogo.viewportSize()!.width > jogo.viewportSize()!.height) expect(await modo(jogo)).toBe('destino');
});

test('dois toques seguidos em um botão que some valem por um', async ({ jogo, hasTouch }) => {
  // Com a garagem ampliada, há piso clicável debaixo de todos os botões.
  await botao(jogo, 'Aproximar').click();
  await botao(jogo, 'Aproximar').click();
  await tempoDeJogo(jogo, 600);
  const alvo = { x: 330, y: 200 };

  await tocar(jogo, alvo, hasTouch);
  await duasVezes(jogo, 'Sair', hasTouch);
  expect(await modo(jogo)).toBe('livre');

  await tocar(jogo, alvo, hasTouch);
  await duasVezes(jogo, 'Andar até', hasTouch);
  expect(await modo(jogo)).toBe('andando');
  await ateChegar(jogo);
  expect((await pes(jogo)).x).toBeCloseTo(alvo.x, 0);

  // Logo depois do botão, um toque em outro lugar continua valendo.
  await tocar(jogo, { x: 300, y: 190 }, hasTouch);
  const outro = await naTela(jogo, { x: 200, y: 230 }); // longe da HUD, que fica acima do destino
  await botao(jogo, 'Andar até').click();
  if (hasTouch) await jogo.touchscreen.tap(outro.x, outro.y);
  else await jogo.mouse.click(outro.x, outro.y);
  await expect.poll(() => modo(jogo)).toBe('destino');

  await semQuadros(jogo, async () => { // para não chegar antes do toque
    await botao(jogo, 'Andar até').click();
    await duasVezes(jogo, 'Parar', hasTouch);
  });
  expect(await modo(jogo)).toBe('livre');

  await recomecar(jogo, MURO, { x: 100, y: 160 });
  await tocar(jogo, { x: 400, y: 160 }, hasTouch);
  await duasVezes(jogo, 'Sair', hasTouch);
  expect(await modo(jogo)).toBe('livre');

  // Na construção, com outro móvel debaixo do botão.
  const construcao = () => jogo.evaluate(() => window.__jogo.cena.construcao.modo.estado.tipo);
  await recomecar(jogo, [[6, 5, 'sul'], [6, 3, 'sul'], [3, 3, 'sul'], [9, 3, 'sul']], { x: 256, y: 300 });
  await jogo.keyboard.press('b');
  for (const [nome, depois] of [['Fechar', 'construcao'], ['Mover', 'movendo']] as const) {
    await tocar(jogo, { x: 240, y: 200 }, hasTouch);
    await expect.poll(construcao).toBe('selecionado');
    await tempoDeJogo(jogo, 50);
    await duasVezes(jogo, nome, hasTouch);
    expect(await construcao()).toBe(depois);
  }
});

test.describe('mouse', () => {
  test.skip(({ hasTouch }) => hasTouch);

  test('o botão direito sobre a HUD ao lado do alvo também cancela', async ({ jogo }) => {
    await tocar(jogo, { x: 300, y: 200 }, false);
    await botao(jogo, 'Andar até').click({ button: 'right' });
    await semRastro(jogo);
    await jogo.keyboard.press('b');
    await tocar(jogo, { x: 80, y: 20 }, false);
    await botao(jogo, 'Mover').click({ button: 'right' });
    expect(await jogo.evaluate(() => window.__jogo.cena.construcao.modo.estado.tipo)).toBe('construcao');
  });

  test('o cursor mostra onde dá para clicar e onde só se arrasta', async ({ jogo }) => {
    const cursor = () => jogo.locator('canvas').evaluate((e) => getComputedStyle(e).cursor);
    const apontar = async (mundo: Ponto) => {
      const p = await naTela(jogo, mundo);
      await jogo.mouse.move(p.x, p.y);
    };
    await apontar({ x: 300, y: 200 });
    await expect.poll(cursor).toBe('pointer');
    await apontar({ x: -80, y: 100 });
    await expect.poll(cursor).toBe('grab');
    await apontar({ x: 80, y: -20 }); // o monitor, desenhado sobre a parede
    await expect.poll(cursor).toBe('pointer');

    await jogo.mouse.down();
    await jogo.mouse.move(600, 300, { steps: 3 });
    await expect.poll(cursor).toBe('grabbing');
    await jogo.mouse.up();
    await expect.poll(cursor).toBe('pointer');

    await apontar({ x: 300, y: 200 });
    await expect.poll(cursor).toBe('pointer');
    await jogo.keyboard.press('b'); // na construção, só os móveis, e sem precisar mexer o mouse
    await expect.poll(cursor).toBe('grab');
    await apontar({ x: 80, y: 20 });
    await expect.poll(cursor).toBe('pointer');
  });
});

test.describe('teclado', () => {
  test.skip(({ hasTouch }) => hasTouch);

  test('Tab, Enter, Enter leva ao computador e começa; segurar Enter não para nem levanta', async ({ jogo }) => {
    await preparar(jogo, [[1, 0, 'sul']], { trabalhos: aceito({ feito: 60_000 }) });
    const kit = jogo.locator('.movel');
    for (let i = 0; i < 8 && !(await kit.evaluate((e) => e === document.activeElement)); i++) await jogo.keyboard.press('Tab');
    await jogo.keyboard.press('Enter');
    await expect(jogo.getByRole('group', { name: 'Kit de computador básico' })).toBeVisible();
    await expect(botao(jogo, 'Continuar trabalho')).toBeFocused();
    for (let i = 0; i < 3; i++) await jogo.keyboard.down('Enter'); // repetição do sistema
    await jogo.keyboard.up('Enter');
    expect(await modo(jogo)).toBe('andando');
    await expect(botao(jogo, 'Parar')).toBeFocused();
    await ateChegar(jogo);
    expect(await pes(jogo)).toEqual({ x: 58, y: 48 });
    await expect(botao(jogo, 'Levantar')).toBeFocused();
    await expect(jogo.locator('.anuncio')).toHaveText('Trabalhando.');
    await jogo.keyboard.press('Enter'); // logo depois de sentar, ainda é o de Parar
    await expect(botao(jogo, 'Levantar')).toBeFocused();
    await semProtecao(jogo);
    await jogo.keyboard.press('Enter');
    await expect(botao(jogo, 'Levantar')).toBeHidden();
    await expect(kit).toBeFocused();

    // Enter para; Esc com o painel de controles aberto fecha só ele; as setas tiram o foco dos botões.
    await recomecar(jogo, undefined, { x: 400, y: 300 });
    await semProtecao(jogo); // a de levantar
    await kit.focus();
    await jogo.keyboard.press('Enter');
    await jogo.keyboard.press('Enter');
    await jogo.keyboard.press('Enter');
    await semRastro(jogo);
    await expect(kit).toBeFocused();
    await jogo.keyboard.press('Enter');
    await jogo.keyboard.press('h');
    await jogo.keyboard.press('Escape');
    expect(await modo(jogo)).toBe('destino');
    await jogo.keyboard.press('ArrowLeft');
    await semRastro(jogo);
    await expect(jogo.locator('body')).toBeFocused();
  });

  test('escolher com Tab um móvel fora da tela o traz de volta', async ({ jogo }) => {
    await jogo.mouse.move(300, 160);
    await jogo.mouse.wheel(0, -900);
    await tempoDeJogo(jogo, 600);
    await jogo.evaluate(() => window.__jogo.cena.camera.deslocar(5000, 5000));
    expect((await naTela(jogo, { x: 128, y: 32 })).x).toBeLessThan(0);
    await jogo.locator('.movel').focus();
    await jogo.keyboard.press('Enter');
    await expect.poll(async () => (await naTela(jogo, { x: 32, y: 32 })).x).toBeGreaterThanOrEqual(12);
    await expect(botao(jogo, 'Trabalhos rápidos')).toBeVisible();
  });

  test('ao chegar, não tira o foco do botão que o jogador escolheu', async ({ jogo }) => {
    await andarAte(jogo, { x: 300, y: 200 }, false);
    await botao(jogo, 'Aproximar').focus();
    await ateChegar(jogo);
    await expect(botao(jogo, 'Aproximar')).toBeFocused();
  });
});
