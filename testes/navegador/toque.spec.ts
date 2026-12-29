import { devices, type Page } from '@playwright/test';
import { dedos, estado, expect, tempoDeJogo, test } from './apoio';

test.use({ deviceScaleFactor: devices['Pixel 7'].deviceScaleFactor });

async function centroJoystick(page: Page) {
  const b = (await page.locator('.joystick').boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

test('o joystick anda na diagonal, para ao soltar e mantém a direção', async ({ jogo }) => {
  const toque = await dedos(jogo);
  const c = await centroJoystick(jogo);
  const antes = await estado(jogo);
  await toque('touchStart', [{ ...c, id: 1 }]);
  await toque('touchMove', [{ x: c.x - 45, y: c.y - 45, id: 1 }]);
  await tempoDeJogo(jogo, 400);
  const durante = await estado(jogo);
  await toque('touchEnd', []);
  await tempoDeJogo(jogo, 80);
  const depois = await estado(jogo);
  await tempoDeJogo(jogo, 150);

  expect(durante.x).toBeLessThan(antes.x - 10);
  expect(durante.y).toBeLessThan(antes.y - 10);
  expect(durante.animacao).toBe('andar-3');
  expect(depois.direcao).toBe('noroeste');
  expect((await estado(jogo)).x).toBe(depois.x);
  expect(depois.vista).toEqual(antes.vista);
});

test('a pinça aproxima e um dedo arrasta', async ({ jogo }) => {
  const toque = await dedos(jogo);
  const tela = jogo.viewportSize()!;
  const m = { x: tela.width / 2, y: tela.height * 0.45 };
  const antes = await estado(jogo);
  await toque('touchStart', [{ x: m.x - 30, y: m.y, id: 1 }, { x: m.x + 30, y: m.y, id: 2 }]);
  for (const d of [40, 50, 60]) {
    await toque('touchMove', [{ x: m.x - d, y: m.y, id: 1 }, { x: m.x + d, y: m.y, id: 2 }]);
  }
  await toque('touchEnd', []);
  const ampliada = await estado(jogo);
  expect(ampliada.vista.zoom / antes.vista.zoom).toBeCloseTo(2, 1);

  await toque('touchStart', [{ ...m, id: 1 }]);
  await toque('touchMove', [{ x: m.x + 40, y: m.y, id: 1 }]);
  await toque('touchEnd', []);
  const arrastada = await estado(jogo);
  expect(arrastada.vista.x).toBeLessThan(ampliada.vista.x - 5);
  expect([arrastada.x, arrastada.y]).toEqual([antes.x, antes.y]);
});

test('os botões de zoom e de Controles aceitam o segundo dedo', async ({ jogo }) => {
  const toque = await dedos(jogo);
  const tela = jogo.viewportSize()!;
  const parado = { x: tela.width / 2, y: tela.height * 0.45, id: 1 };
  const antes = await estado(jogo);
  await toque('touchStart', [parado]);
  for (const nome of ['Aproximar', 'Controles']) {
    const b = (await jogo.getByRole('button', { name: nome, exact: true }).boundingBox())!;
    const segundo = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 };
    await toque('touchStart', [parado, segundo]);
    await toque('touchEnd', [segundo]);
  }
  await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeCloseTo(antes.vista.zoom * 1.3, 2);
  await expect(jogo.locator('#controles')).toBeVisible();
  await toque('touchEnd', []);
});

test('dá para andar e mover a câmera ao mesmo tempo', async ({ jogo }) => {
  const toque = await dedos(jogo);
  const c = await centroJoystick(jogo);
  const tela = jogo.viewportSize()!;
  const livre = { x: tela.width * 0.6, y: tela.height * 0.4 };
  const antes = await estado(jogo);
  await toque('touchStart', [{ ...c, id: 1 }]);
  await toque('touchMove', [{ x: c.x + 60, y: c.y, id: 1 }]);
  await toque('touchStart', [{ x: c.x + 60, y: c.y, id: 1 }, { ...livre, id: 2 }]);
  await toque('touchMove', [{ x: c.x + 60, y: c.y, id: 1 }, { x: livre.x - 50, y: livre.y, id: 2 }]);
  await tempoDeJogo(jogo, 300);
  const depois = await estado(jogo);
  await toque('touchEnd', []);
  expect(depois.x).toBeGreaterThan(antes.x + 10);
  expect(depois.vista.x).toBeGreaterThan(antes.vista.x + 5);
  expect(depois.vista.zoom).toBeCloseTo(antes.vista.zoom);
});
