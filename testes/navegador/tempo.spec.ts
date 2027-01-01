import type { Page } from '@playwright/test';
import { expect, semQuadros, test } from './apoio';

test.use({ comKit: false });

const tempo = (page: Page) => page.evaluate(() => window.__jogo.cena.partida.tempo);

/** O navegador de teste não esconde a aba de verdade: avisa a página como se a tivesse escondido. */
const esconder = (page: Page, sim: boolean) =>
  page.evaluate((sim) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => sim });
    document.dispatchEvent(new Event('visibilitychange'));
  }, sim);

test('em segundo plano o tempo para e continua do mesmo ponto; sem o foco, com a janela à vista, ele anda', async ({ jogo }) => {
  const quadro = () => jogo.evaluate(() => {
    const { cena } = window.__jogo;
    const antes = cena.partida.tempo;
    cena.update(0, 1000);
    return Math.round(cena.partida.tempo - antes);
  });
  await esconder(jogo, true);
  expect(await quadro()).toBe(0); // mesmo que o navegador ainda desenhe algum quadro
  const parado = await tempo(jogo);
  // Sem quadros, como em uma aba escondida, por bem mais do que um quadro lento.
  await semQuadros(jogo, async () => {
    await jogo.evaluate(() => (document.body.dataset.fim = String(performance.now() + 2500)));
    await jogo.waitForFunction(() => performance.now() > Number(document.body.dataset.fim), null, { polling: 50 });
    await esconder(jogo, false);
  });
  await expect.poll(() => tempo(jogo)).toBeGreaterThan(parado);
  const voltou = await jogo.evaluate(() => performance.now() - Number(document.body.dataset.fim));
  expect(await tempo(jogo) - parado).toBeLessThan(voltou + 500); // os 2.500 não entraram

  await jogo.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect(await quadro()).toBe(1000);
  const semFoco = await tempo(jogo);
  await expect.poll(() => tempo(jogo)).toBeGreaterThan(semFoco);
});
