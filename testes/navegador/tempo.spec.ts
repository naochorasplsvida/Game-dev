import type { Page } from '@playwright/test';
import { estado, expect, semQuadros, test } from './apoio';

test.use({ comKit: false });

const SEMANA = 5 * 60_000;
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

test('a falência para a partida, e a nova começa do zero sem recarregar', async ({ jogo }) => {
  const resumo = () => jogo.evaluate(() => {
    const { partida, construcao, loja } = window.__jogo.cena;
    const { tempo: _, personagem: __, ...resto } = partida;
    return JSON.stringify({ ...resto, modo: construcao.modo.estado.tipo, loja: loja.modo.estado.tipo });
  });
  const inicio = await resumo();
  const posicao = await estado(jogo);
  await jogo.evaluate((quase) => {
    document.body.dataset.pagina = 'a mesma';
    const { partida } = window.__jogo.cena;
    partida.dinheiro = 0;
    partida.tempo = quase;
  }, 15 * SEMANA - 1);
  await expect.poll(() => jogo.evaluate(() => window.__jogo.cena.partida.falida)).toBe(true);
  expect(await jogo.evaluate(() => {
    const { cena } = window.__jogo;
    cena.update(0, 1000);
    return cena.partida.tempo;
  })).toBe(15 * SEMANA);
  await expect(jogo.locator('.dinheiro')).toHaveText(/R\$\s0/);
  await jogo.getByRole('button', { name: 'Loja', exact: true }).click();
  await expect(jogo.locator('.motivo')).toHaveText(/Partida encerrada/);

  await jogo.evaluate(async () => {
    const { cena } = window.__jogo;
    const antiga = cena.loja;
    cena.novaPartida();
    while (cena.loja === antiga) await new Promise(requestAnimationFrame);
  });
  expect(await resumo()).toBe(inicio);
  expect(await tempo(jogo)).toBeLessThan(5000);
  expect(await estado(jogo)).toEqual(posicao);
  await expect(jogo.locator('.dinheiro')).toHaveText(/R\$\s1\.000/);
  await expect(jogo.locator('.loja')).toBeHidden();
  expect(await jogo.evaluate(() => document.body.dataset.pagina)).toBe('a mesma');
});
