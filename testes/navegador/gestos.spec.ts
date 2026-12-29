import { devices, type Page } from '@playwright/test';
import { dedos, estado, expect, test } from './apoio';

interface Registro {
  toques: { x: number; y: number }[];
  cancelamentos: number;
  arrastes: string[];
}
declare global {
  interface Window {
    __registro: Registro;
  }
}

/** Anota o que a câmera avisa. Com `capturar`, o arraste vai para um dono no lugar dela. */
const anotar = (page: Page, capturar = false) =>
  page.evaluate((capturar) => {
    const r: Registro = { toques: [], cancelamentos: 0, arrastes: [] };
    window.__registro = r;
    window.__jogo.cena.camera.gestos = {
      aoTocar: (p) => r.toques.push(p),
      aoCancelar: () => r.cancelamentos++,
      capturarArraste: () => {
        if (!capturar) return null;
        r.arrastes.push('inicio');
        return { mover: () => r.arrastes.push('mover'), soltar: () => r.arrastes.push('soltar') };
      },
    };
  }, capturar);
const registro = (page: Page) => page.evaluate(() => window.__registro);
const densidade = (page: Page) => page.evaluate(() => Math.min(devicePixelRatio, 3));

test.describe('mouse', () => {
  test.skip(({ hasTouch }) => hasTouch);

  test('até 4 px é toque; acima disso a câmera parte sem pular', async ({ jogo }) => {
    await anotar(jogo);
    const antes = await estado(jogo);
    await jogo.mouse.move(600, 400);
    await jogo.mouse.down();
    await jogo.mouse.move(604, 400);
    expect((await estado(jogo)).vista).toEqual(antes.vista);
    await jogo.mouse.up();
    expect((await registro(jogo)).toques).toEqual([{ x: 604, y: 400 }]);

    await jogo.mouse.move(600, 400);
    await jogo.mouse.down();
    await jogo.mouse.move(605, 400);
    const partida = (await estado(jogo)).vista;
    expect(antes.vista.x - partida.x).toBeCloseTo(1 / antes.vista.zoom, 3);
    await jogo.mouse.move(600, 400); // voltar ao começo não o transforma em toque de novo
    await jogo.mouse.up();
    expect((await registro(jogo)).toques).toHaveLength(1);
  });

  test('o botão direito cancela, sem menu, sem toque e sem mover a câmera', async ({ jogo }) => {
    await anotar(jogo);
    await jogo.evaluate(() => {
      window.addEventListener('contextmenu', (e) => {
        document.body.dataset.menu = e.defaultPrevented ? 'impedido' : 'aberto';
      });
    });
    const antes = await estado(jogo);
    await jogo.mouse.move(600, 400);
    await jogo.mouse.down({ button: 'right' });
    await jogo.mouse.move(700, 450, { steps: 3 });
    await jogo.mouse.up({ button: 'right' });
    expect(await registro(jogo)).toEqual({ toques: [], cancelamentos: 1, arrastes: [] });
    expect((await estado(jogo)).vista).toEqual(antes.vista);
    await expect(jogo.locator('body')).toHaveAttribute('data-menu', 'impedido');
  });

  test('o dono é decidido ao encostar, e um toque curto não o aciona', async ({ jogo }) => {
    await anotar(jogo, true);
    const antes = await estado(jogo);
    await jogo.mouse.move(600, 400);
    await jogo.mouse.down();
    expect((await registro(jogo)).arrastes).toEqual(['inicio']);
    await jogo.mouse.up();
    expect(await registro(jogo)).toMatchObject({ arrastes: ['inicio'], toques: [{ x: 600, y: 400 }] });

    await anotar(jogo, true);
    await jogo.mouse.down();
    await jogo.mouse.move(640, 400);
    await jogo.mouse.move(660, 400);
    await jogo.mouse.up();
    expect((await registro(jogo)).arrastes).toEqual(['inicio', 'mover', 'mover', 'soltar']);
    expect((await estado(jogo)).vista).toEqual(antes.vista);
  });

  test('botão direito, perda de foco e redimensionar encerram o arraste do objeto', async ({ jogo }) => {
    const antes = await estado(jogo);
    const interrupcoes = [
      async () => {
        await jogo.mouse.down({ button: 'right' });
        await jogo.mouse.up({ button: 'right' });
      },
      () => jogo.evaluate(() => void window.dispatchEvent(new Event('blur'))),
      () => jogo.evaluate(() => void window.__jogo.cena.scale.refresh()),
    ];
    for (const [i, interromper] of interrupcoes.entries()) {
      await anotar(jogo, true);
      await jogo.mouse.move(660, 400);
      await jogo.mouse.down();
      await jogo.mouse.move(600, 400);
      await interromper();
      await jogo.mouse.move(500, 400);
      await jogo.mouse.up();
      const { arrastes, ...resto } = await registro(jogo);
      expect(resto).toEqual({ toques: [], cancelamentos: i === 0 ? 1 : 0 });
      // Apertar o direito também avisa um movimento, parado, antes de encerrar.
      expect(arrastes.slice(-2)).toEqual(['mover', 'soltar']);
      expect(arrastes.filter((a) => a === 'soltar')).toHaveLength(1);
    }

    // O botão do meio continua sendo da câmera.
    expect((await estado(jogo)).vista).toEqual(antes.vista);
    await jogo.mouse.down({ button: 'middle' });
    await jogo.mouse.move(400, 400);
    await jogo.mouse.up({ button: 'middle' });
    expect((await estado(jogo)).vista.x).toBeGreaterThan(antes.vista.x);
    expect((await registro(jogo)).toques).toEqual([]);
  });
});

test.describe('dedos', () => {
  test.use({ deviceScaleFactor: devices['Pixel 7'].deviceScaleFactor });
  test.skip(({ hasTouch }) => !hasTouch);

  const meio = (page: Page) => {
    const { width, height } = page.viewportSize()!;
    return { x: Math.round(width / 2), y: Math.round(height * 0.45) };
  };

  test('até 8 px é toque; acima disso a câmera parte sem pular', async ({ jogo }) => {
    const toque = await dedos(jogo);
    await anotar(jogo);
    const antes = await estado(jogo);
    const m = meio(jogo);
    await toque('touchStart', [{ ...m, id: 1 }]);
    await toque('touchMove', [{ x: m.x + 7, y: m.y, id: 1 }]);
    await toque('touchEnd', []);
    expect((await registro(jogo)).toques).toHaveLength(1);
    expect((await estado(jogo)).vista).toEqual(antes.vista);

    await toque('touchStart', [{ ...m, id: 1 }]);
    await toque('touchMove', [{ x: m.x + 10, y: m.y, id: 1 }]);
    const { vista } = await estado(jogo);
    await toque('touchEnd', []);
    const andou = (antes.vista.x - vista.x) * vista.zoom;
    expect(andou / (await densidade(jogo))).toBeCloseTo(2, 1);
    expect((await registro(jogo)).toques).toHaveLength(1);
  });

  test('a pinça nunca é toque e tira o objeto da mão, sem levar a câmera de um salto', async ({ jogo }) => {
    const toque = await dedos(jogo);
    await anotar(jogo, true);
    const antes = await estado(jogo);
    const m = meio(jogo);
    const a = { x: m.x - 60, y: m.y, id: 1 };
    await toque('touchStart', [{ x: m.x - 30, y: m.y, id: 1 }]);
    await toque('touchMove', [a]);
    expect((await estado(jogo)).vista).toEqual(antes.vista);
    await toque('touchStart', [a, { x: m.x + 60, y: m.y, id: 2 }]);
    expect((await estado(jogo)).vista).toEqual(antes.vista);
    await toque('touchMove', [{ ...a, x: m.x - 75 }, { x: m.x + 75, y: m.y, id: 2 }]);
    await toque('touchEnd', []);
    expect((await estado(jogo)).vista.zoom / antes.vista.zoom).toBeCloseTo(150 / 120, 1);
    expect(await registro(jogo)).toEqual({
      toques: [], cancelamentos: 0, arrastes: ['inicio', 'mover', 'soltar'],
    });
  });
});
