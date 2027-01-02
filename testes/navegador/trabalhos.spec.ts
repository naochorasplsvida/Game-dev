import type { Page } from '@playwright/test';
import { ROTACOES } from '../../src/regras/construcao';
import type { TrabalhoAtual } from '../../src/regras/trabalhos';
import { aceito, acionar, botao, estado, expect, passar, preparar, seguidos, centro, semOfertas, semProtecao, teclar, tempoDeJogo, test } from './apoio';

const LUGAR = { x: 58, y: 48, direcao: 'leste' as const };
const SEMANA = 300_000;
const OFERTAS = [
  { id: 1, trabalho: 'mecanica-luta' as const, some: 2 * SEMANA },
  { id: 2, trabalho: 'desenhar-icones' as const, some: 2 * SEMANA },
];
const lista = () => ({ ...semOfertas(), ofertas: OFERTAS });

const jogoAgora = (page: Page) => page.evaluate(() => {
  const { partida, andar, trabalhos, personagem } = window.__jogo.cena;
  const { atual } = partida.trabalhos;
  return {
    dinheiro: partida.dinheiro / 100,
    tempo: partida.tempo,
    trabalhando: atual?.trabalhando?.computador ?? null,
    feito: atual && atual.feito + (atual.trabalhando ? partida.tempo - atual.trabalhando.desde : 0),
    andar: andar.modo.estado.tipo,
    janela: trabalhos.modo.estado.tipo,
    emPe: personagem.sprite.visible,
  };
});
const quadros = (page: Page) => page.evaluate(() =>
  window.__jogo.cena.children.list
    .map((o) => o as Phaser.GameObjects.Sprite)
    .filter((o) => ['kit-trabalhando', 'tela-monitor'].includes(o.texture?.key) && o.visible)
    .map((o) => o.texture.key).sort());
const escolherComputador = async (page: Page, n = 0) => {
  await semProtecao(page);
  await page.locator('.movel').nth(n).dispatchEvent('click');
  await expect(page.locator('.contextual')).toBeVisible();
};
const abrirPrimeira = async (page: Page) => {
  await semProtecao(page);
  await page.locator('.oferta').first().dispatchEvent('click');
};
/** Já sentado e trabalhando, sem passar pela caminhada. */
const sentado = async (page: Page, atual: Partial<TrabalhoAtual> = {}, mudancas = {}) => {
  await preparar(page, [[1, 0, 'sul']], { tempo: 1, personagem: LUGAR, trabalhos: aceito(atual), ...mudancas });
  await page.evaluate(() => window.__jogo.cena.expediente.sentar(1));
  await expect(botao(page, 'Levantar')).toBeVisible();
};

test('da lista à entrega: aceita, vai, senta, trabalha, levanta, continua e recebe uma vez', async ({ jogo, hasTouch }) => {
  await preparar(jogo, [[1, 0, 'sul']], { tempo: 1, dinheiro: 700_00, personagem: { x: 256, y: 240, direcao: 'sul' }, trabalhos: lista() });
  await escolherComputador(jogo);
  await expect(jogo.locator('.contextual button')).toHaveText(['Trabalhos rápidos', /^Criar jogo.*Em breve$/, 'Sair']);
  const criar = botao(jogo, /^Criar jogo/);
  await expect(criar).toHaveAttribute('aria-disabled', 'true');
  await criar.focus(); // o teclado também chega até ele
  await expect(criar).toBeFocused();
  await acionar(jogo, /^Criar jogo/);
  await expect(criar).toBeVisible();

  await acionar(jogo, 'Trabalhos rápidos');
  await expect(jogo.getByRole('dialog', { name: 'Trabalhos rápidos' })).toBeVisible();
  await acionar(jogo, 'Mecânica simples de luta, R$ 60, Design, fácil, 6 min, prazo de 3 semanas');
  await expect(jogo.getByRole('dialog', { name: 'Mecânica simples de luta' })).toContainText('3 semanas (15 min)');
  const p = await centro(jogo, 'Aceitar trabalho');
  await semProtecao(jogo);
  await seguidos(jogo, hasTouch, p, p); // o segundo não cai em Parar nem na garagem
  await expect.poll(async () => (await jogoAgora(jogo)).andar).toBe('andando');
  await expect(jogo.locator('.anuncio')).toHaveText('Trabalho aceito.');
  await expect(jogo.locator('.progresso')).toHaveText('0%');
  expect((await jogoAgora(jogo)).trabalhando).toBeNull();

  await passar(jogo, 5000);
  expect(await jogoAgora(jogo)).toMatchObject({ trabalhando: 1, andar: 'livre', emPe: false });
  expect(await estado(jogo)).toMatchObject({ x: LUGAR.x, y: LUGAR.y });
  expect(await quadros(jogo)).toEqual(['kit-trabalhando', 'tela-monitor']);
  await expect(jogo.locator('.joystick')).toBeHidden();
  await expect(botao(jogo, 'Parar')).toBeHidden();
  await passar(jogo, 90_000);
  await expect(jogo.locator('.progresso')).toHaveText(/^2[56]%$/);

  await acionar(jogo, 'Levantar');
  const { feito } = await jogoAgora(jogo);
  await expect(jogo.locator('.anuncio')).toHaveText('Trabalho em pausa.');
  await passar(jogo, 30_000);
  expect(await jogoAgora(jogo)).toMatchObject({ trabalhando: null, feito, emPe: true });
  expect(await quadros(jogo)).toEqual([]);
  expect(await estado(jogo)).toMatchObject(LUGAR);

  await escolherComputador(jogo);
  await expect(jogo.locator('.contextual button')).toHaveText(['Continuar trabalho', 'Trabalhos rápidos', /^Criar jogo/, 'Sair']);
  await acionar(jogo, 'Continuar trabalho'); // já está no lugar
  await expect(botao(jogo, 'Levantar')).toBeVisible();
  await passar(jogo, 300_000);
  expect(await jogoAgora(jogo)).toMatchObject({ dinheiro: 760, trabalhando: null, feito: null, emPe: true });
  await expect(botao(jogo, 'Levantar')).toBeHidden();
  await expect(jogo.locator('.progresso')).toBeHidden();
  await passar(jogo, 60_000);
  expect((await jogoAgora(jogo)).dinheiro).toBe(760);
});

test('levanta com WASD, andando até outro lugar e ao construir, mas não com janelas', async ({ jogo, hasTouch }) => {
  await sentado(jogo);
  for (const tecla of ['l', 'e']) {
    const { tempo } = await jogoAgora(jogo);
    await teclar(jogo, tecla);
    await tempoDeJogo(jogo, 100);
    expect((await jogoAgora(jogo)).tempo - tempo).toBeLessThan(1000); // parado, a não ser pelos quadros até abrir
    await teclar(jogo, 'Escape');
    expect((await jogoAgora(jogo)).trabalhando).toBe(1);
  }
  // Tocar no chão só pergunta.
  const p = await jogo.evaluate(() => {
    const r = window.__jogo.cena.camera.paraTela({ x: 400, y: 250, largura: 0, altura: 0 });
    const d = Math.min(devicePixelRatio, 3);
    return { x: r.x / d, y: r.y / d };
  });
  await semProtecao(jogo);
  if (hasTouch) await jogo.touchscreen.tap(p.x, p.y);
  else await jogo.mouse.click(p.x, p.y);
  await expect(botao(jogo, 'Andar até')).toBeVisible();
  expect((await jogoAgora(jogo)).trabalhando).toBe(1);
  await teclar(jogo, 'Escape'); // fecha a pergunta, e não levanta
  expect((await jogoAgora(jogo)).trabalhando).toBe(1);
  await teclar(jogo, 'Escape');
  expect((await jogoAgora(jogo)).trabalhando).toBeNull();

  await sentado(jogo);
  await semProtecao(jogo);
  if (hasTouch) await jogo.touchscreen.tap(p.x, p.y);
  else await jogo.mouse.click(p.x, p.y);
  await acionar(jogo, 'Andar até');
  await passar(jogo, 6000);
  expect(await jogoAgora(jogo)).toMatchObject({ trabalhando: null, emPe: true });
  expect((await estado(jogo)).x).toBeCloseTo(400, 0);

  await sentado(jogo);
  await teclar(jogo, 'b');
  await tempoDeJogo(jogo, 50);
  expect(await quadros(jogo)).toEqual([]);
  expect(await jogoAgora(jogo)).toMatchObject({ trabalhando: null, emPe: true });
  await teclar(jogo, 'b');
  await tempoDeJogo(jogo, 50);
  expect((await jogoAgora(jogo)).trabalhando).toBeNull();

  await sentado(jogo);
  await jogo.keyboard.down('ArrowDown');
  await tempoDeJogo(jogo, 200);
  await jogo.keyboard.up('ArrowDown');
  expect(await jogoAgora(jogo)).toMatchObject({ trabalhando: null, emPe: true });
  expect((await estado(jogo)).y).toBeGreaterThan(LUGAR.y);
});

test('a lista não muda com a janela aberta, não deixa aceitar outro e volta ao mesmo lugar', async ({ jogo }) => {
  await sentado(jogo, { feito: 162_000 });
  await jogo.evaluate((ofertas) => (window.__jogo.cena.partida.trabalhos.ofertas = ofertas), OFERTAS);
  await escolherComputador(jogo);
  await expect(jogo.locator('.contextual button')).toHaveText(['Trabalhos rápidos', /^Criar jogo/, 'Sair']);
  await acionar(jogo, 'Trabalhos rápidos');
  const itens = jogo.locator('.oferta');
  await expect(itens).toHaveCount(3);
  await expect(itens.first()).toContainText('45%');
  const antes = await itens.allInnerTexts();
  await acionar(jogo, /^Desenhar ícones/);
  await expect(jogo.locator('.motivo:visible')).toHaveText('Termine o trabalho atual antes');
  await acionar(jogo, 'Aceitar trabalho');
  expect(await jogoAgora(jogo)).toMatchObject({ janela: 'detalhe', trabalhando: 1 });
  await teclar(jogo, 'Escape');
  await expect(botao(jogo, /^Desenhar ícones/)).toBeFocused();
  await acionar(jogo, 'Fechar os trabalhos');
  await escolherComputador(jogo);
  await acionar(jogo, 'Trabalhos rápidos');
  expect((await itens.allInnerTexts()).slice(1)).toEqual(antes.slice(1));
  await acionar(jogo, /^Mecânica simples de luta 45%/);
  await expect(jogo.getByRole('dialog')).toContainText('R$ 60 no prazo');
  await acionar(jogo, 'Continuar'); // já sentado, só fecha
  expect(await jogoAgora(jogo)).toMatchObject({ janela: 'fechada', trabalhando: 1 });
});

test('o prazo vencido paga a parte pronta, em pausa ou não, e explica a conta', async ({ jogo }) => {
  await sentado(jogo, { feito: 200_000, vence: 12 * SEMANA }, { // depois das semanas em que sempre há trabalhos
    tempo: 9 * SEMANA, divida: { total: 1000_00, multa: 0, pago: 1000_00, automatico: false },
  });
  await acionar(jogo, 'Levantar');
  await jogo.evaluate(() => { // em pausa, para a conta não depender de quantos quadros passaram
    const { partida } = window.__jogo.cena;
    Object.assign(partida.trabalhos.atual!, { feito: 288_000, vence: partida.tempo + 1000 });
  });
  const antes = (await jogoAgora(jogo)).dinheiro;
  await passar(jogo, 2000);
  await expect(jogo.locator('.cartao h2')).toHaveText('O prazo acabou: R$ 45');
  await expect(jogo.locator('.cartao p')).toHaveText('Mecânica simples de luta estava 80% pronto.');
  expect(await jogoAgora(jogo)).toMatchObject({ dinheiro: antes + 45, trabalhando: null, feito: null });
  await acionar(jogo, 'Ver a conta');
  const conta = jogo.getByRole('dialog', { name: 'Conta do trabalho' });
  await expect(conta.locator('dd')).toHaveText(['R$ 60', '− R$ 12', '− R$ 3', 'R$ 45']);
  await acionar(jogo, 'Ver trabalhos');
  await expect(jogo.getByRole('dialog')).toContainText('Nenhum trabalho agora.');
  await acionar(jogo, 'Fechar');
  await expect(jogo.locator('.cartao')).toBeHidden();
});

test('o aviso de trabalho novo abre a lista, e o personagem vai ao computador mais perto', async ({ jogo }) => {
  await preparar(jogo, [[1, 0, 'sul'], [12, 4, 'sul']], {
    tempo: 9 * SEMANA, personagem: { x: 400, y: 280, direcao: 'sul' }, divida: { total: 1000_00, multa: 0, pago: 1000_00, automatico: false },
    trabalhos: { ...semOfertas(), semente: 1, proximaOferta: 9 * SEMANA + 50 },
  });
  await expect(async () => {
    await passar(jogo, 10_000);
    await expect(jogo.locator('.cartao h2')).toHaveText('Trabalho novo', { timeout: 100 });
  }).toPass();
  await acionar(jogo, 'Ver trabalhos');
  await abrirPrimeira(jogo);
  await acionar(jogo, 'Aceitar trabalho');
  await expect(jogo.locator('.cartao')).toBeHidden();
  await passar(jogo, 5000);
  expect((await jogoAgora(jogo)).trabalhando).toBe(2);
  // O trabalho é do jogador: continua no outro computador.
  await passar(jogo, 10_000);
  await acionar(jogo, 'Levantar');
  const { feito } = await jogoAgora(jogo);
  await escolherComputador(jogo, 0);
  await acionar(jogo, 'Continuar trabalho');
  await passar(jogo, 8000);
  const depois = await jogoAgora(jogo);
  expect(depois.trabalhando).toBe(1);
  expect(depois.feito!).toBeGreaterThan(feito!);
});

test('a pergunta da dívida não levanta; a falência e a nova partida não deixam nada', async ({ jogo }) => {
  await sentado(jogo, { vence: 20 * SEMANA, total: 30 * SEMANA }, { tempo: 11 * SEMANA - 500, dinheiro: 2000_00 });
  await passar(jogo, 1000);
  await expect(async () => {
    await passar(jogo, 1000);
    await expect(jogo.getByRole('dialog')).toBeVisible({ timeout: 100 });
  }).toPass();
  expect((await jogoAgora(jogo)).trabalhando).toBe(1);
  await acionar(jogo, 'Agora não');
  await teclar(jogo, 'Escape');
  await expect(jogo.getByRole('dialog')).toBeHidden();
  const { feito } = await jogoAgora(jogo);
  await passar(jogo, 1000);
  expect((await jogoAgora(jogo)).feito!).toBeGreaterThanOrEqual(feito! + 1000);

  // Última chance: o trabalho espera a resposta, e continua depois dela.
  await sentado(jogo, { vence: 20 * SEMANA, total: 30 * SEMANA }, { tempo: 15 * SEMANA - 500, dinheiro: 2000_00 });
  await passar(jogo, 1000);
  await expect(jogo.getByRole('dialog')).toBeVisible();
  expect((await jogoAgora(jogo)).trabalhando).toBe(1);

  await sentado(jogo, { vence: 20 * SEMANA, total: 30 * SEMANA }, { tempo: 15 * SEMANA - 500, dinheiro: 0, ultimaChance: null });
  await passar(jogo, 1000);
  await expect(jogo.getByRole('dialog', { name: 'Falência' })).toBeVisible();
  await acionar(jogo, 'Nova partida');
  await expect(jogo.getByRole('dialog')).toBeHidden();
  await expect(botao(jogo, 'Levantar')).toBeHidden();
  await expect(jogo.locator('.progresso')).toBeHidden();
  expect(await quadros(jogo)).toEqual([]);
  expect(await jogoAgora(jogo)).toMatchObject({ dinheiro: 1000, feito: null, emPe: true });
});

test('fora do jogo, o trabalho e o desenho param; ao voltar, continuam', async ({ jogo }) => {
  await sentado(jogo);
  await jogo.evaluate(() => window.dispatchEvent(new Event('blur')));
  await tempoDeJogo(jogo, 100);
  const { feito } = await jogoAgora(jogo);
  await passar(jogo, 5000);
  expect(await jogoAgora(jogo)).toMatchObject({ trabalhando: 1, feito });
});

test('a dica do computador vale até o primeiro trabalho', async ({ jogo }) => {
  await preparar(jogo, [[1, 0, 'sul']], { tempo: 1, trabalhos: lista() });
  const dica = jogo.locator('.dica-computador');
  await jogo.evaluate(() => document.querySelector('.dica')!.classList.add('sumir'));
  await expect(dica).toBeVisible();
  await jogo.evaluate(() => { window.__jogo.cena.partida.trabalhos.atual = null; });
  await escolherComputador(jogo);
  await expect(dica).toBeHidden();
  await acionar(jogo, 'Trabalhos rápidos');
  await abrirPrimeira(jogo);
  await acionar(jogo, 'Aceitar trabalho');
  await jogo.evaluate(() => window.__jogo.cena.andar.interromper());
  await tempoDeJogo(jogo, 50);
  await expect(dica).toBeHidden();
});

test('nada sai da tela nem cobre o que não deve, em cada formato e rotação', async ({ jogo, hasTouch }, info) => {
  test.skip(info.project.name === 'celular-deitado', 'o projeto celular já percorre as telas deitadas');
  const problemas: string[] = [];
  const medir = (onde: string, seletor: string, evitar: string, piso = false) => jogo.evaluate(({ onde, seletor, evitar, piso }) => {
    const caixas = (s: string) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    const [a] = caixas(seletor);
    if (!a) return [`${onde}: sem ${seletor}`];
    const erros: string[] = [];
    if (a.left < 11 || a.top < 7 || a.right > innerWidth - 7 || a.bottom > innerHeight - 7) erros.push(`${onde}: ${seletor} cortado`);
    if (caixas(evitar).some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)) erros.push(`${onde}: ${seletor} sobre ${evitar}`);
    if (piso) {
      const { camera } = window.__jogo.cena;
      const r = camera.paraTela({ x: 0, y: 0, largura: 512, altura: 320 });
      const d = Math.min(devicePixelRatio, 3);
      if (a.right > r.x / d && a.top < (r.y + r.altura) / d && a.left < (r.x + r.largura) / d) erros.push(`${onde}: ${seletor} sobre o piso`);
    }
    return erros;
  }, { onde, seletor, evitar, piso });
  const FIXOS = '.dinheiro, .semana, .abrir-menu, .construir, .camera, .joystick, .expediente';
  for (const [width, height] of hasTouch ? [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024]] : [[1366, 650], [768, 1024]]) {
    await jogo.setViewportSize({ width: width!, height: height! });
    await expect.poll(() => jogo.evaluate(() => window.__jogo.cena.scale.displaySize.width)).toBeCloseTo(width!, 0);
    for (const rotacao of ROTACOES) {
      const onde = `${width} x ${height}, ${rotacao}`;
      await preparar(jogo, [[1, 4, rotacao]], {
        tempo: 1, dinheiro: 12_345_678_90, personagem: { x: 256, y: 240, direcao: 'sul' }, trabalhos: aceito({ vence: 200_000 }),
      });
      await escolherComputador(jogo);
      await expect(botao(jogo, 'Continuar trabalho')).toBeVisible();
      await tempoDeJogo(jogo, 30);
      problemas.push(...await medir(onde, '.contextual', FIXOS));
      await jogo.evaluate(() => window.__jogo.cena.andar.irAoComputador(1));
      await jogo.evaluate(() => {
        const { cena } = window.__jogo;
        for (let i = 0; i < 2000 && cena.andar.modo.estado.tipo === 'andando'; i++) cena.update(0, 1000 / 60);
      });
      // Com o aviso de atraso, que é o painel mais alto.
      await expect(jogo.locator('.sem-tempo')).toBeVisible();
      problemas.push(...await medir(onde, '.expediente', FIXOS.replace(', .expediente', ''), !hasTouch && width === 1366 || width! > height!));
      problemas.push(...await medir(onde, '.progresso', '.contextual'));
      const folga = await jogo.evaluate(() => {
        const { cena } = window.__jogo;
        const d = Math.min(devicePixelRatio, 3);
        const { y } = cena.camera.paraTela(cena.moveis.areaComAlguem(cena.partida.objetos[0]!));
        return y / d - document.querySelector('.progresso')!.getBoundingClientRect().bottom;
      });
      if (folga < 3) problemas.push(`${onde}: progresso a ${folga} do desenho`);
    }
  }
  expect(problemas).toEqual([]);
});
