import type { Page } from '@playwright/test';
import { expect, tempoDeJogo, test } from './apoio';

/** A loja ainda não tem tela: a compra é feita direto nas regras. */
const comprar = (page: Page) =>
  page.evaluate(() => {
    const { cena } = window.__jogo;
    const { partida } = cena;
    // O mesmo que `comprar` faz; o módulo das regras não fica ao alcance da página.
    partida.dinheiro -= 300_00;
    partida.estoque['kit-basico'] -= 1;
    partida.compraPendente = { tipo: 'kit-basico', preco: 300_00 };
    cena.construcao.colocarCompra();
  });

const situacao = (page: Page) =>
  page.evaluate(() => {
    const { construcao, partida, children } = window.__jogo.cena;
    return {
      modo: construcao.modo.estado.tipo,
      dinheiro: partida.dinheiro,
      estoque: partida.estoque['kit-basico'],
      kits: partida.objetos.length,
      desenhados: children.list.filter((o) => o.type === 'Sprite' && (o as Phaser.GameObjects.Sprite).texture.key === 'kit-basico')
        .map((o) => (o as Phaser.GameObjects.Sprite).alpha),
      botoes: document.querySelectorAll('.movel').length,
    };
  });

const botao = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true });

test('um móvel comprado aparece, é posto no lugar e some se o jogador desistir', async ({ jogo }) => {
  const inicial = await situacao(jogo);
  const { kits } = inicial;

  for (const desistir of [() => botao(jogo, 'Cancelar').click(), () => botao(jogo, 'Sair da construção').click()]) {
    await comprar(jogo);
    expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', dinheiro: 700_00, estoque: 4, kits, botoes: kits });
    expect((await situacao(jogo)).desenhados.at(-1)).toBe(0.6);
    await desistir();
    expect(await situacao(jogo)).toEqual(inicial);
    await expect(jogo.locator('.anuncio')).toHaveText('Compra desfeita.');
  }

  await comprar(jogo);
  await botao(jogo, 'Girar').click();
  await botao(jogo, 'Girar').click();
  await expect(jogo.locator('.situacao')).toHaveText('Pode ficar aqui');
  await botao(jogo, 'Confirmar').click();
  const depois = await situacao(jogo);
  expect(depois).toMatchObject({ modo: 'normal', dinheiro: 700_00, estoque: 4, kits: kits + 1, botoes: kits + 1 });
  expect(depois.desenhados).toEqual(Array(kits + 1).fill(1));
  await expect(jogo.locator('.anuncio')).toHaveText('Móvel posicionado.');

  // Recomeçar com uma compra sem lugar a desfaz, em vez de prender o dinheiro.
  await comprar(jogo);
  await jogo.evaluate(async () => {
    const { cena } = window.__jogo;
    const antes = cena.construcao;
    cena.scene.restart();
    while (cena.construcao === antes) await new Promise(requestAnimationFrame);
  });
  expect(await situacao(jogo)).toEqual(depois);
});

test('o relógio anda com o jogo e para na construção', async ({ jogo }) => {
  const falta = () => jogo.evaluate(() => window.__jogo.cena.partida.proximaReposicao);
  const inicio = await falta();
  await expect.poll(falta).toBeLessThan(inicio - 200);

  await botao(jogo, 'Construir').click();
  await tempoDeJogo(jogo, 50);
  const parado = await falta();
  await tempoDeJogo(jogo, 400);
  expect(await falta()).toBe(parado);

  await botao(jogo, 'Sair da construção').click();
  await expect.poll(falta).toBeLessThan(parado);
  expect(await falta()).toBeGreaterThan(parado - 5000); // continua de onde parou
});
