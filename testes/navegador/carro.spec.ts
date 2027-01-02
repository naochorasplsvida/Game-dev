import type { Page } from '@playwright/test';
import { acionar, botao, centro, estado, expect, passar, preparar, seguidos, semProtecao, teclar, tempoDeJogo, test } from './apoio';

test.use({ comKit: false });

const CARRO = { x: 256, y: 90 };
const naTela = (page: Page, { x, y }: { x: number; y: number }) => page.evaluate(({ x, y }) => {
  const r = window.__jogo.cena.camera.paraTela({ x, y, largura: 0, altura: 0 });
  const d = Math.min(devicePixelRatio, 3);
  return { x: r.x / d, y: r.y / d };
}, { x, y });
const imagens = (page: Page, textura: string) => page.evaluate((textura) =>
  window.__jogo.cena.children.list
    .map((o) => o as Phaser.GameObjects.Image)
    .filter((o) => o.type === 'Image' && o.texture.key === textura && o.visible)
    .map(({ x, y, depth, alpha }) => ({ x, y, depth, alpha })), textura);
/** Anda em linha reta por quadros simulados, até parar. */
const andarReto = (page: Page, de: { x: number; y: number }, tecla: string) => page.evaluate(({ de, tecla }) => {
  const { cena } = window.__jogo;
  cena.personagem.posicao = { ...de };
  window.dispatchEvent(new KeyboardEvent('keydown', { code: tecla, key: tecla }));
  for (let i = 0; i < 300; i++) cena.update(0, 1000 / 60);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: tecla, key: tecla }));
  return { ...cena.personagem.posicao };
}, { de, tecla });

const tocar = async (page: Page, mundo: { x: number; y: number }, comDedo: boolean) => {
  await semProtecao(page);
  const p = await naTela(page, mundo);
  if (comDedo) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
  return page.evaluate(() => window.__jogo.cena.andar.modo.estado.tipo);
};
const partida = (page: Page) => page.evaluate(() => {
  const { dinheiro, garagem } = window.__jogo.cena.partida;
  return { dinheiro: dinheiro / 100, carro: garagem.carro !== null };
});
async function vender(page: Page) {
  await page.locator('.sobre-carro').dispatchEvent('click');
  await acionar(page, 'Vender carro');
  await acionar(page, 'Vender');
}

test('o carro segura o personagem por todos os lados, e ao sair libera o lugar', async ({ jogo }) => {
  await preparar(jogo, [], { tempo: 1 });
  expect(await imagens(jogo, 'carro')).toEqual([{ x: 256, y: 160, depth: 156, alpha: 1 }]);
  expect(await andarReto(jogo, { x: 256, y: 240 }, 'KeyW')).toEqual({ x: 256, y: 160 });
  expect(await andarReto(jogo, { x: 100, y: 80 }, 'KeyD')).toEqual({ x: 200, y: 80 });
  expect(await andarReto(jogo, { x: 420, y: 80 }, 'KeyA')).toEqual({ x: 312, y: 80 });
  // Recomeçar a cena não o traz de volta nem o leva embora.
  await preparar(jogo, []);
  expect(await imagens(jogo, 'carro')).toHaveLength(1);

  await vender(jogo);
  await tempoDeJogo(jogo, 50);
  expect(await imagens(jogo, 'carro')).toEqual([]);
  expect(await andarReto(jogo, { x: 256, y: 240 }, 'KeyW')).toEqual({ x: 256, y: 4 });
  await preparar(jogo, []);
  expect(await imagens(jogo, 'carro')).toEqual([]);
});

test('tocar no carro abre as opções dele, e Sair, outro toque e as teclas as fecham', async ({ jogo, hasTouch }) => {
  await preparar(jogo, [], { tempo: 1 });
  expect(await tocar(jogo, CARRO, hasTouch)).toBe('carro');
  await expect(jogo.getByRole('group', { name: 'Carro antigo' })).toBeVisible();
  await expect(jogo.locator('.contextual button')).toHaveText(['Vender carro', 'Sair']);
  await tempoDeJogo(jogo, 50);
  expect(await imagens(jogo, 'carro-silhueta')).toHaveLength(16);
  await acionar(jogo, 'Sair');
  await expect(jogo.locator('.contextual')).toBeHidden();
  await tempoDeJogo(jogo, 50);
  expect(await imagens(jogo, 'carro-silhueta')).toEqual([]);

  await tocar(jogo, CARRO, hasTouch);
  expect(await tocar(jogo, { x: 100, y: 100 }, hasTouch)).toBe('destino');
  await acionar(jogo, 'Andar até');
  expect(await tocar(jogo, CARRO, hasTouch)).toBe('carro'); // no meio do caminho, para
  await expect(botao(jogo, 'Parar')).toBeHidden();
  if (!hasTouch) {
    await teclar(jogo, 'ArrowDown');
    await expect(jogo.locator('.contextual')).toBeHidden();
  }
  expect(await partida(jogo)).toEqual({ dinheiro: 1000, carro: true });
  await teclar(jogo, 'b'); // na construção, não é alvo de nada
  await expect(jogo.locator('.sobre-carro')).toBeHidden();
});

test('a venda pergunta antes, paga uma vez só e libera o lugar na hora', async ({ jogo, hasTouch }) => {
  await preparar(jogo, [], { tempo: 1 });
  await tocar(jogo, CARRO, hasTouch);
  await acionar(jogo, 'Vender carro');
  const janela = jogo.getByRole('dialog', { name: 'Vender o carro?' });
  await expect(janela).toContainText('Você recebeR$ 450');
  await expect(janela.getByRole('heading')).toBeFocused();
  await teclar(jogo, 'Enter'); // no título, não responde
  await acionar(jogo, 'Ficar com o carro');
  await expect(janela).toBeHidden();
  expect(await partida(jogo)).toEqual({ dinheiro: 1000, carro: true });
  await expect(jogo.locator('.sobre-carro')).toBeFocused();

  await tocar(jogo, CARRO, hasTouch);
  await acionar(jogo, 'Vender carro');
  await semProtecao(jogo);
  const p = await centro(jogo, 'Vender');
  await seguidos(jogo, hasTouch, p, p);
  await expect(janela).toBeHidden();
  expect(await partida(jogo)).toEqual({ dinheiro: 1450, carro: false });
  await expect(jogo.locator('.aviso')).toHaveText('Carro vendido por R$ 450.');
  await expect(jogo.locator('.dinheiro strong')).toHaveText('R$ 1.450');
  await expect(jogo.locator('.sobre-carro')).toBeHidden();
  expect(await tocar(jogo, CARRO, hasTouch)).toBe('destino'); // agora é só chão
  await acionar(jogo, 'Andar até');
  await passar(jogo, 6000);
  expect((await estado(jogo)).y).toBeCloseTo(CARRO.y, 0);

  await jogo.evaluate(() => window.__jogo.cena.novaPartida());
  await expect.poll(() => partida(jogo)).toEqual({ dinheiro: 1000, carro: true });
});

test('a compra não cai no carro, e ali a construção diz o motivo', async ({ jogo }) => {
  await preparar(jogo, [], { tempo: 1 });
  await teclar(jogo, 'l');
  await acionar(jogo, /^Comprar/);
  await acionar(jogo, 'Confirmar compra');
  const previa = () => jogo.evaluate(() => {
    const e = window.__jogo.cena.construcao.modo.estado;
    return e.tipo === 'movendo' ? { validade: e.validade, coluna: e.previa.coluna, linha: e.previa.linha } : null;
  });
  const sugerido = (await previa())!;
  expect(sugerido.validade).toBe('valido');
  await tempoDeJogo(jogo, 50);
  expect((await imagens(jogo, 'carro'))[0]!.alpha).toBe(0.6);
  // Ao lado, para não tampar os faróis. Três colunas para a direita, fica sobre ele.
  expect(sugerido.coluna + 3 <= 6 || sugerido.coluna >= 10).toBe(true);
  const subir = sugerido.linha - 2;
  await teclar(jogo, 'ArrowUp', subir);
  await teclar(jogo, 'ArrowRight', 3);
  await expect(jogo.locator('.situacao > span')).toHaveText('O carro ocupa este lugar');
  await expect(botao(jogo, 'Confirmar')).toHaveAttribute('aria-disabled', 'true');
  expect((await previa())!.validade).toBe('no-carro');
  await teclar(jogo, 'ArrowLeft', 3);
  await teclar(jogo, 'ArrowDown', subir);
  await acionar(jogo, 'Confirmar');
  expect((await imagens(jogo, 'carro'))[0]!.alpha).toBe(1);
  // O personagem chega ao computador.
  await jogo.evaluate(() => window.__jogo.cena.andar.irAoComputador(null));
  await jogo.evaluate(() => {
    const { cena } = window.__jogo;
    for (let i = 0; i < 2000 && cena.andar.modo.estado.tipo === 'andando'; i++) cena.update(0, 1000 / 60);
  });
  await expect(jogo.locator('.anuncio')).toHaveText('Chegou.');
});

test('o começo cabe na tela em cada formato, com o personagem à vista', async ({ jogo, hasTouch }, info) => {
  test.skip(info.project.name === 'celular-deitado', 'o projeto celular já percorre as telas deitadas');
  for (const [width, height] of hasTouch ? [[320, 568], [390, 844], [568, 320], [844, 390]] : [[1366, 650]]) {
    await jogo.setViewportSize({ width: width!, height: height! });
    await expect.poll(() => jogo.evaluate(() => window.__jogo.cena.scale.displaySize.width)).toBeCloseTo(width!, 0);
    const { x, y } = await estado(jogo);
    const [a, b] = [await naTela(jogo, { x: x - 12, y: y - 44 }), await naTela(jogo, { x: x + 12, y })];
    const coberto = await jogo.evaluate(({ a, b }) =>
      [...document.querySelectorAll('#hud .painel, .joystick, .botao')]
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible')
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < b.x && r.right > a.x && r.top < b.y && r.bottom > a.y;
        }).map((e) => e.className), { a, b });
    expect(coberto, `${width} x ${height}`).toEqual([]);
    expect(a.x > 0 && a.y > 0 && b.x < width! && b.y < height!).toBe(true);
  }
});
