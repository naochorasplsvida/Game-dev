import type { Frame, Page } from '@playwright/test';
import { dedos, estado, expect, passar, semProtecao, semQuadros, tempoDeJogo, test, teclar } from './apoio';

test.use({ comKit: false });

const tempo = (page: Page | Frame) => page.evaluate(() => window.__jogo.cena.partida.tempo);
/** Quanto o tempo anda em um quadro de 1 s. */
const quadro = (page: Page | Frame) => page.evaluate(() => {
  const { cena } = window.__jogo;
  const antes = cena.partida.tempo;
  cena.update(0, 1000);
  return Math.round(cena.partida.tempo - antes);
});

/** O navegador de teste não esconde a aba de verdade: avisa a página como se a tivesse escondido. */
const esconder = (page: Page, sim: boolean) =>
  page.evaluate((sim) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => sim });
    document.dispatchEvent(new Event('visibilitychange'));
  }, sim);
const avisar = (page: Page, evento: 'blur' | 'focus') =>
  page.evaluate((evento) => void window.dispatchEvent(new Event(evento)), evento);

test('fora do jogo o tempo para, e só volta com um clique, um toque ou uma tecla', async ({ jogo, hasTouch }) => {
  const volta = jogo.locator('.volta');
  const semana = jogo.locator('.semana .oculto');
  const piso = await jogo.evaluate(() => {
    const r = window.__jogo.cena.camera.paraTela({ x: 400, y: 250, largura: 0, altura: 0 });
    const d = Math.min(devicePixelRatio, 3);
    return { x: r.x / d, y: r.y / d };
  });
  const clicar = () => (hasTouch ? jogo.touchscreen.tap(piso.x, piso.y) : jogo.mouse.click(piso.x, piso.y));
  const trocarDeAba = async () => {
    await esconder(jogo, true);
    expect(await quadro(jogo)).toBe(0);
    await esconder(jogo, false);
  };
  const maneiras: [sair: () => Promise<unknown>, voltar: () => Promise<unknown>][] = [
    [() => avisar(jogo, 'blur'), clicar],
    [trocarDeAba, () => teclar(jogo, 'Escape')],
    [trocarDeAba, clicar],
  ];
  // Ficar sem mexer, com o jogo em uso, não para o tempo.
  const inicio = await tempo(jogo);
  await passar(jogo, 60_000);
  expect(await tempo(jogo)).toBeGreaterThanOrEqual(inicio + 60_000);
  await expect(volta).toBeHidden();

  for (const [sair, voltar] of maneiras) {
    await sair();
    await avisar(jogo, 'focus'); // receber o foco, sozinho, não basta
    expect(await quadro(jogo)).toBe(0);
    await expect(semana).toHaveText('Semana 1, em pausa');
    await expect(volta).toHaveText(hasTouch ? /Toque no jogo para continuar/ : /Clique no jogo para continuar/);
    await expect(volta).toBeVisible();
    await expect(jogo.locator('.dica')).toBeHidden();
    await semProtecao(jogo);
    await voltar();
    expect(await quadro(jogo)).toBe(1000);
    await expect(semana).toHaveText('Semana 1');
    await expect(volta).toBeHidden();
  }
  // O toque que voltou também escolheu o lugar.
  expect(await jogo.evaluate(() => window.__jogo.cena.andar.modo.estado.tipo)).toBe('destino');
  // A HUD do lugar escolhido não cobre o texto, mesmo com o lugar embaixo dele. Em tela baixa não sobra outro lado.
  if (jogo.viewportSize()!.height < 500) return;
  await avisar(jogo, 'blur');
  await expect(volta).toBeVisible();
  const texto = (await volta.boundingBox())!;
  await jogo.evaluate(({ x, y }) => {
    const { vista } = window.__jogo.cena.camera;
    const escala = vista.zoom / Math.min(devicePixelRatio, 3);
    vista.x += (x.de - x.para) / escala;
    vista.y += (y.de - y.para) / escala;
  }, { x: { de: piso.x, para: texto.x + texto.width / 2 }, y: { de: piso.y, para: texto.y + texto.height } });
  await tempoDeJogo(jogo, 50);
  const [a, b] = [(await volta.boundingBox())!, (await jogo.locator('.contextual').boundingBox())!];
  expect(a.y >= b.y + b.height || b.y >= a.y + a.height || a.x >= b.x + b.width || b.x >= a.x + a.width).toBe(true);
});

test('sair solta as teclas e guarda os avisos, e o tempo escondido não conta ao voltar', async ({ jogo }) => {
  await jogo.keyboard.down('KeyA');
  const x = async () => (await estado(jogo)).x;
  const inicio = await x();
  await expect.poll(x).toBeLessThan(inicio);
  await avisar(jogo, 'blur');
  await tempoDeJogo(jogo, 50);
  const parou = await x();
  await tempoDeJogo(jogo, 200);
  expect(await x()).toBe(parou);
  await passar(jogo, 20_000);
  await expect(jogo.locator('.cartao')).toBeVisible();

  const parado = await tempo(jogo);
  // Sem quadros, como em uma aba escondida, por bem mais do que um quadro lento.
  await esconder(jogo, true);
  await semQuadros(jogo, async () => {
    await jogo.evaluate(() => (document.body.dataset.fim = String(performance.now() + 2500)));
    await jogo.waitForFunction(() => performance.now() > Number(document.body.dataset.fim), null, { polling: 50 });
    await esconder(jogo, false);
  });
  await teclar(jogo, 'c');
  await expect.poll(() => tempo(jogo)).toBeGreaterThan(parado);
  const voltou = await jogo.evaluate(() => performance.now() - Number(document.body.dataset.fim));
  expect(await tempo(jogo) - parado).toBeLessThan(voltou + 500); // os 2.500 não entraram
  await passar(jogo, 13_000);
  await expect(jogo.locator('.cartao')).toBeHidden();
});

test('dentro de outra página, começa andando, e mexer fora do quadro pausa', async ({ page, hasTouch }) => {
  await page.route('**/fora', (rota) => rota.fulfill({
    contentType: 'text/html',
    body: '<body style="margin:0"><p style="margin:0;height:60px">Fora</p>'
      + '<iframe src="/" style="border:0;width:100vw;height:calc(100vh - 60px)"></iframe>',
  }));
  await page.goto('/fora');
  const jogo = page.frames()[1]!;
  await jogo.waitForFunction(() => window.__jogo?.cena?.camera !== undefined);
  expect(await quadro(jogo)).toBe(1000);
  const tocar = async (x: number, y: number) => {
    if (hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  };
  const { width, height } = page.viewportSize()!;
  // Arrastar com o dedo não leva o foco ao quadro sozinho.
  if (hasTouch) {
    const toque = await dedos(page);
    await toque('touchStart', [{ x: width / 2, y: height / 2, id: 1 }]);
    await toque('touchMove', [{ x: width / 2 + 40, y: height / 2, id: 1 }]);
    await toque('touchEnd', []);
  } else await tocar(width / 2, height / 2);
  expect(await quadro(jogo)).toBe(1000);
  // Janelas que abrem e fecham lá dentro não contam como sair.
  for (const tecla of ['l', 'l', 'm', 'm']) await page.keyboard.press(tecla);
  expect(await quadro(jogo)).toBe(1000);

  await tocar(20, 30);
  await expect.poll(() => quadro(jogo)).toBe(0);
  await expect(jogo.locator('.volta')).toBeVisible();
  await tocar(width / 2, height / 2);
  expect(await quadro(jogo)).toBe(1000);
  await expect(jogo.locator('.volta')).toBeHidden();
});
