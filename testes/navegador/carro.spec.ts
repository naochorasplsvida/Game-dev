import type { Page } from '@playwright/test';
import { acionar, botao, estado, expect, preparar, semProtecao, teclar, tempoDeJogo, test } from './apoio';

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

test('o carro segura o personagem por todos os lados, e ao sair libera o lugar', async ({ jogo }) => {
  await preparar(jogo, [], { tempo: 1 });
  expect(await imagens(jogo, 'carro')).toEqual([{ x: 256, y: 160, depth: 156, alpha: 1 }]);
  expect(await andarReto(jogo, { x: 256, y: 240 }, 'KeyW')).toEqual({ x: 256, y: 160 });
  expect(await andarReto(jogo, { x: 100, y: 80 }, 'KeyD')).toEqual({ x: 200, y: 80 });
  expect(await andarReto(jogo, { x: 420, y: 80 }, 'KeyA')).toEqual({ x: 312, y: 80 });
  // Recomeçar a cena não o traz de volta nem o leva embora.
  await preparar(jogo, []);
  expect(await imagens(jogo, 'carro')).toHaveLength(1);

  await jogo.evaluate(() => window.__jogo.cena.retirarCarro());
  await tempoDeJogo(jogo, 50);
  expect(await imagens(jogo, 'carro')).toEqual([]);
  expect(await andarReto(jogo, { x: 256, y: 240 }, 'KeyW')).toEqual({ x: 256, y: 4 });
  await preparar(jogo, []);
  expect(await imagens(jogo, 'carro')).toEqual([]);
});

test('tocar no carro não abre nada, e ao lado dele ainda se anda', async ({ jogo, hasTouch }) => {
  await preparar(jogo, [], { tempo: 1 });
  const tocar = async (mundo: { x: number; y: number }) => {
    await semProtecao(jogo);
    const p = await naTela(jogo, mundo);
    if (hasTouch) await jogo.touchscreen.tap(p.x, p.y);
    else await jogo.mouse.click(p.x, p.y);
    return jogo.evaluate(() => window.__jogo.cena.andar.modo.estado.tipo);
  };
  expect(await tocar(CARRO)).toBe('livre');
  await expect(jogo.locator('.contextual')).toBeHidden();
  expect(await tocar({ x: 100, y: 100 })).toBe('destino');
  await expect(botao(jogo, 'Andar até')).toBeVisible();
  expect(await tocar(CARRO)).toBe('livre');
  await expect(jogo.locator('.contextual')).toBeHidden();
  // O contorno já funciona, à espera das opções.
  expect(await imagens(jogo, 'carro-silhueta')).toEqual([]);
  await jogo.evaluate(() => (window.__jogo.cena.carroSelecionado = true));
  await tempoDeJogo(jogo, 50);
  expect(await imagens(jogo, 'carro-silhueta')).toHaveLength(16);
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
  for (let linha = sugerido.linha; linha > 2; linha--) await teclar(jogo, 'ArrowUp');
  await expect(jogo.locator('.situacao > span')).toHaveText('O carro ocupa este lugar');
  await expect(botao(jogo, 'Confirmar')).toHaveAttribute('aria-disabled', 'true');
  expect((await previa())!.validade).toBe('no-carro');
  for (let linha = 2; linha < sugerido.linha; linha++) await teclar(jogo, 'ArrowDown');
  await acionar(jogo, 'Confirmar');
  expect((await imagens(jogo, 'carro'))[0]!.alpha).toBe(1);
  // O personagem chega ao computador.
  await semProtecao(jogo);
  await jogo.locator('.movel').dispatchEvent('click');
  await acionar(jogo, 'Andar até');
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
