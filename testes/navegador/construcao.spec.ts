import type { Page } from '@playwright/test';
import { dedos, estado, expect, garagemInteiraVisivel, seguidos, semProtecao, semQuadros, tempoDeJogo, test } from './apoio';

type Ponto = { x: number; y: number };

const situacao = (page: Page) =>
  page.evaluate(() => {
    const { construcao, partida } = window.__jogo.cena;
    const e = construcao.modo.estado;
    const { coluna, linha, rotacao } = e.tipo === 'movendo' ? e.previa : partida.objetos[0]!;
    return {
      modo: e.tipo,
      validade: e.tipo === 'movendo' ? e.validade : null,
      lugar: [coluna, linha, rotacao],
      gravado: JSON.stringify(partida.objetos),
    };
  });
const modo = async (page: Page) => (await situacao(page)).modo;
const lugar = async (page: Page) => (await situacao(page)).lugar;

/** Centro da base do móvel na tela e tamanho da célula, em pixels CSS. */
const movel = (page: Page) =>
  page.evaluate(() => {
    const { cena } = window.__jogo;
    const e = cena.construcao.modo.estado;
    const o = e.tipo === 'movendo' ? e.previa : cena.partida.objetos[0]!;
    const deitado = o.rotacao === 'leste' || o.rotacao === 'oeste';
    const d = Math.min(devicePixelRatio, 3);
    const r = cena.camera.paraTela({
      x: o.coluna * 32, y: o.linha * 32, largura: (deitado ? 2 : 3) * 32, altura: (deitado ? 3 : 2) * 32,
    });
    return {
      x: (r.x + r.largura / 2) / d,
      y: (r.y + r.altura / 2) / d,
      celula: (32 * cena.camera.vista.zoom) / d,
    };
  });

const botao = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true });

async function tocar(page: Page, p: Ponto, comDedo: boolean) {
  if (comDedo) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

/** Entra na construção, escolhe o móvel e começa a movê-lo, só com cliques ou toques. */
async function pegar(page: Page, comDedo: boolean) {
  await botao(page, 'Construir').click();
  await tocar(page, await movel(page), comDedo);
  await expect.poll(() => modo(page)).toBe('selecionado');
  await botao(page, 'Mover').click();
  await expect.poll(() => modo(page)).toBe('movendo');
}

/** Arrasta o móvel por um número de células, com mouse ou dedo. */
async function arrastar(page: Page, colunas: number, linhas: number, comDedo: boolean) {
  const { x, y, celula } = await movel(page);
  const antes = await lugar(page);
  const ate = (parte: number) => ({ x: x + colunas * celula * parte, y: y + linhas * celula * parte });
  const chegou = () =>
    expect
      .poll(async () => (await lugar(page)).slice(0, 2))
      .toEqual([Number(antes[0]) + colunas, Number(antes[1]) + linhas]);
  if (comDedo) {
    const toque = await dedos(page);
    await toque('touchStart', [{ x, y, id: 1 }]);
    for (const parte of [0.3, 0.7, 1]) await toque('touchMove', [{ ...ate(parte), id: 1 }]);
    await chegou();
    await toque('touchEnd', []);
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(ate(1).x, ate(1).y, { steps: 4 });
    await chegou();
    await page.mouse.up();
  }
}

const INICIO = [1, 0, 'sul'];

test('toque duplo em Construir entra ou sai uma vez só', async ({ jogo, hasTouch }) => {
  const b = (await botao(jogo, 'Construir').boundingBox())!;
  const p = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  for (const depois of ['construcao', 'normal']) {
    await semProtecao(jogo);
    await seguidos(jogo, hasTouch, p, p);
    expect(await modo(jogo)).toBe(depois);
  }
});

test('seleciona, arrasta, gira e confirma, sem mexer na câmera', async ({ jogo, hasTouch }) => {
  const antes = await estado(jogo);
  await pegar(jogo, hasTouch);
  await arrastar(jogo, 9, 4, hasTouch);
  await botao(jogo, 'Girar').click();
  expect(await situacao(jogo)).toMatchObject({ lugar: [10, 4, 'oeste'], validade: 'valido' });
  await expect(jogo.locator('.situacao span')).toHaveText('Pode ficar aqui');
  expect(JSON.parse((await situacao(jogo)).gravado)[0]).toMatchObject({ coluna: 1, linha: 0 });

  await botao(jogo, 'Confirmar').click();
  expect(await situacao(jogo)).toMatchObject({ modo: 'construcao', lugar: [10, 4, 'oeste'] });
  await expect(jogo.locator('.canto')).toContainText('Móvel posicionado.');
  await expect(jogo.locator('.canto')).toContainText('em um móvel para mudá-lo de lugar.');
  await botao(jogo, 'Sair da construção').click();
  expect(await modo(jogo)).toBe('normal');
  const depois = await estado(jogo);
  expect(depois.vista).toEqual(antes.vista);
  expect([depois.x, depois.y]).toEqual([antes.x, antes.y]);
});

test('Cancelar e Sair devolvem o móvel ao lugar e à rotação exatos', async ({ jogo, hasTouch }) => {
  const { gravado } = await situacao(jogo);
  const desenho = () =>
    jogo.evaluate(() => {
      const s = window.__jogo.cena.children.list.find(
        (o) => o.type === 'Sprite' && (o as Phaser.GameObjects.Sprite).texture.key === 'kit-basico',
      ) as Phaser.GameObjects.Sprite;
      return [s.x, s.y, s.frame.name, s.alpha, s.depth];
    });
  const original = await desenho();
  await pegar(jogo, hasTouch);
  await arrastar(jogo, 6, 4, hasTouch);
  await botao(jogo, 'Girar').click();
  await botao(jogo, 'Cancelar').click();
  expect(await situacao(jogo)).toMatchObject({ modo: 'selecionado', lugar: INICIO, gravado });
  await expect.poll(desenho).toEqual(original);

  await botao(jogo, 'Mover').click();
  await arrastar(jogo, 3, 5, hasTouch);
  await botao(jogo, 'Sair da construção').click();
  expect(await situacao(jogo)).toMatchObject({ modo: 'normal', lugar: INICIO, gravado });
  await expect.poll(desenho).toEqual(original);
  await expect(jogo.locator('.canto')).toBeHidden();
});

test('posição inválida mostra o motivo e não confirma', async ({ jogo, hasTouch }) => {
  await pegar(jogo, hasTouch);
  const { gravado } = await situacao(jogo);
  const confirmar = botao(jogo, 'Confirmar');
  await arrastar(jogo, 4, 8, hasTouch); // encostado na parede de baixo, com a frente para ela
  await expect(jogo.locator('.situacao span')).toHaveText('Sem acesso ao computador');
  await expect(confirmar).toHaveAttribute('aria-disabled', 'true');
  await confirmar.click({ force: true }); // o Playwright esperaria o botão ser habilitado
  await expect(jogo.locator('.situacao')).toHaveClass(/recusado/);
  await expect(jogo.locator('.anuncio')).toHaveText('Sem acesso ao computador.');
  expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', gravado });

  await arrastar(jogo, -6, 0, hasTouch);
  await expect(jogo.locator('.situacao span')).toHaveText('Fora da garagem');
  await arrastar(jogo, 3, -5, hasTouch);
  await expect(confirmar).toHaveAttribute('aria-disabled', 'false');
});

test('o que está fora do móvel continua movendo a câmera', async ({ jogo, hasTouch }) => {
  await pegar(jogo, hasTouch);
  const antes = await estado(jogo);
  const m = await movel(jogo);
  const livre = { x: m.x + m.celula * 6, y: m.y + m.celula * 5 };
  if (hasTouch) {
    const toque = await dedos(jogo);
    await toque('touchStart', [{ ...livre, id: 1 }]);
    await toque('touchMove', [{ x: livre.x - 60, y: livre.y, id: 1 }]);
    await toque('touchEnd', []);
  } else {
    await jogo.mouse.move(livre.x, livre.y);
    await jogo.mouse.down();
    await jogo.mouse.move(livre.x - 60, livre.y, { steps: 3 });
    await jogo.mouse.up();
  }
  expect((await estado(jogo)).vista.x).toBeGreaterThan(antes.vista.x + 10);
  expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', lugar: INICIO });
});

test('confirmar sobre o personagem o afasta, e o móvel segura quem anda', async ({ jogo, hasTouch }) => {
  await pegar(jogo, hasTouch);
  await arrastar(jogo, 6, 6, hasTouch); // mesa de x = 224 a 320 e y = 192 a 230; ele está em 256, 240
  await botao(jogo, 'Confirmar').click();
  // Vai para a frente do kit, fora de toda a área dele, que termina em y = 256.
  await expect.poll(async () => (await estado(jogo)).y).toBe(256 + 4);
  expect((await estado(jogo)).x).toBe(256);
  await botao(jogo, 'Sair da construção').click();

  await jogo.keyboard.down('KeyW');
  await expect.poll(async () => (await estado(jogo)).y).toBe(249 + 4); // encostado na cadeira
  await expect.poll(async () => (await estado(jogo)).animacao).toBe('parado-4');
  await jogo.keyboard.up('KeyW');

  // Sai pela esquerda, sobe e volta: a lateral da mesa também segura.
  await jogo.evaluate(() => {
    window.__jogo.cena.personagem.posicao = { x: 190, y: 204 };
  });
  await jogo.keyboard.down('KeyD');
  await expect.poll(async () => (await estado(jogo)).x).toBe(224 - 9);
  await expect.poll(async () => (await estado(jogo)).animacao).toBe('parado-2');
});

test('com zoom, arrastar até a borda leva a câmera junto', async ({ jogo, hasTouch }) => {
  await pegar(jogo, hasTouch);
  await arrastar(jogo, 5, 3, hasTouch);
  const { vista } = await estado(jogo);
  const mais = botao(jogo, 'Aproximar');
  for (let i = 0; i < 3; i++) await mais.click();
  const largura = jogo.viewportSize()!.width;
  await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeCloseTo(vista.zoom * 1.3 ** 3, 3);
  const m = await movel(jogo);
  const borda = { x: largura - 3, y: m.y };
  const toque = hasTouch ? await dedos(jogo) : null;
  if (toque) {
    await toque('touchStart', [{ x: m.x, y: m.y, id: 1 }]);
    await toque('touchMove', [{ ...borda, id: 1 }]);
  } else {
    await jogo.mouse.move(m.x, m.y);
    await jogo.mouse.down();
    await jogo.mouse.move(borda.x, borda.y);
  }
  // A câmera para quando a parede direita aparece, com o móvel ainda sob o ponteiro.
  await expect
    .poll(() => jogo.evaluate(() => window.__jogo.cena.cameras.main.worldView.right), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(511);
  expect(Math.abs((await movel(jogo)).x - borda.x)).toBeLessThan((await movel(jogo)).celula);
  if (toque) await toque('touchEnd', []);
  else await jogo.mouse.up();
  const parada = (await estado(jogo)).vista;
  await tempoDeJogo(jogo, 150);
  expect((await estado(jogo)).vista).toEqual(parada);
});

test('recomeçar no meio de um movimento volta ao modo normal, com o móvel no lugar', async ({ jogo, hasTouch }) => {
  await pegar(jogo, hasTouch);
  await arrastar(jogo, 5, 4, hasTouch);
  await jogo.evaluate(async () => {
    const { cena } = window.__jogo;
    const antiga = cena.construcao;
    cena.scene.restart();
    while (cena.construcao === antiga) await new Promise(requestAnimationFrame);
  });
  expect(await situacao(jogo)).toMatchObject({ modo: 'normal', lugar: INICIO });
  await expect(jogo.locator('.canto')).toBeHidden();
  await expect(jogo.locator('.movel')).toHaveCount(1);
  await expect(jogo.locator('.movel')).toBeEnabled(); // ao mover ele fica desativado
  await jogo.keyboard.press('b'); // com ouvintes repetidos, entraria e sairia
  expect(await modo(jogo)).toBe('construcao');
  await tocar(jogo, await movel(jogo), hasTouch);
  await expect.poll(() => modo(jogo)).toBe('selecionado');
});

const TAMANHOS: [largura: number, altura: number, projeto: string][] = [
  [320, 568, 'celular'], [390, 844, 'celular'], [568, 320, 'celular'], [844, 390, 'celular'], [768, 1024, 'celular'],
  [1366, 650, 'computador'], [1280, 720, 'computador'], [1024, 768, 'computador'],
];
for (const [width, height, projeto] of TAMANHOS) test(`em ${width} x ${height}, a interface cabe na tela e nada se sobrepõe`, async ({ jogo, hasTouch }, info) => {
  test.skip(info.project.name !== projeto);
  const conferir = async (nome: string) => {
    await expect.poll(() => garagemInteiraVisivel(jogo), { message: nome }).toBe(true);
    // Duas atualizações da tela, para as posições acompanharem o novo tamanho.
    const caixas = await jogo.evaluate(async () => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      return [...document.querySelectorAll('.dinheiro, .semana, .abrir-menu, .construir, .camera, .canto, .contextual, .joystick, .dica')]
        .filter((e) => getComputedStyle(e).visibility === 'visible')
        .map((e) => ({ nome: e.className, r: e.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0)
        .map(({ nome, r }) => ({ nome, x: r.x, y: r.y, r: r.right, b: r.bottom }));
    });
    for (const [i, a] of caixas.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.r <= width && a.b <= height, `${nome}: ${a.nome} cortado`).toBe(true);
      for (const b of caixas.slice(i + 1)) {
        const sobrepostos = a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
        expect(sobrepostos, `${nome}: ${a.nome} sobre ${b.nome}`).toBe(false);
      }
    }
    const cortados = await jogo.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.canto .botao, .contextual .botao, .situacao')]
        .filter((e) => e.scrollWidth > e.clientWidth)
        .map((e) => e.textContent),
    );
    expect(cortados, nome).toEqual([]);
  };
  await jogo.setViewportSize({ width, height });
  await conferir('normal');
  await botao(jogo, 'Construir').click();
  await conferir('construção');
  await tocar(jogo, await movel(jogo), hasTouch);
  await expect(jogo.locator('.contextual')).toBeVisible();
  await conferir('selecionado');
  await botao(jogo, 'Mover').click();
  for (const linhas of [8, -8]) {
    await arrastar(jogo, linhas > 0 ? 6 : 0, linhas, hasTouch);
    await conferir('movendo');
  }
  await botao(jogo, 'Sair da construção').click();
});

test.describe('mouse e teclado', () => {
  test.skip(({ hasTouch }) => hasTouch);

  test('Esc e botão direito voltam um nível por vez e desfazem o movimento', async ({ jogo }) => {
    const { gravado } = await situacao(jogo);
    const direito = async () => {
      await jogo.mouse.move(700, 500);
      await jogo.mouse.click(700, 500, { button: 'right' });
    };
    for (const voltar of [() => jogo.keyboard.press('Escape'), direito]) {
      await pegar(jogo, false);
      await arrastar(jogo, 5, 4, false);
      await jogo.keyboard.press('r');
      expect(await lugar(jogo)).toEqual([6, 4, 'oeste']);
      const niveis = [];
      for (let i = 0; i < 4; i++) {
        await voltar();
        niveis.push(await modo(jogo));
      }
      expect(niveis).toEqual(['selecionado', 'construcao', 'normal', 'normal']);
      expect(await situacao(jogo)).toMatchObject({ lugar: INICIO, gravado });
    }
  });

  test('o botão direito durante o arraste cancela, e soltar o esquerdo não faz nada', async ({ jogo }) => {
    await pegar(jogo, false);
    const { x, y, celula } = await movel(jogo);
    await jogo.mouse.move(x, y);
    await jogo.mouse.down();
    await jogo.mouse.move(x + celula * 4, y + celula * 4, { steps: 3 });
    await expect.poll(() => lugar(jogo)).toEqual([5, 4, 'sul']);
    await jogo.mouse.down({ button: 'right' });
    await jogo.mouse.up({ button: 'right' });
    await jogo.mouse.move(x + celula * 7, y + celula * 5);
    await jogo.mouse.up();
    expect(await situacao(jogo)).toMatchObject({ modo: 'selecionado', lugar: INICIO });
  });

  test('soltar antes do próximo quadro não perde o último trecho do arraste', async ({ jogo }) => {
    await pegar(jogo, false);
    const { x, y, celula } = await movel(jogo);
    await jogo.mouse.move(x, y);
    await jogo.mouse.down();
    await semQuadros(jogo, async () => {
      await jogo.mouse.move(x + celula * 5, y + celula * 5);
      await jogo.mouse.up();
    });
    expect(await lugar(jogo)).toEqual([6, 5, 'sul']);

    // Enter no meio do arraste também confirma onde o ponteiro está.
    const agora = await movel(jogo);
    await jogo.mouse.move(agora.x, agora.y);
    await jogo.mouse.down();
    await semQuadros(jogo, async () => {
      await jogo.mouse.move(agora.x + celula * 2, agora.y);
      await jogo.keyboard.press('Enter');
    });
    await jogo.mouse.up();
    expect(await situacao(jogo)).toMatchObject({ modo: 'construcao', lugar: [8, 5, 'sul'] });
  });

  test('girar ou usar as setas antes de o arraste começar não faz o móvel saltar', async ({ jogo }) => {
    await pegar(jogo, false);
    for (const [tecla, depois] of [['r', [1, 0, 'oeste']], ['ArrowRight', [2, 0, 'oeste']]] as const) {
      const { x, y } = await movel(jogo);
      await jogo.mouse.move(x, y);
      await jogo.mouse.down();
      await jogo.keyboard.press(tecla);
      expect(await lugar(jogo)).toEqual(depois);
      await jogo.mouse.move(x + 6, y);
      await jogo.mouse.up();
      expect(await lugar(jogo)).toEqual(depois);
    }
  });

  test('depois de clicar em Girar, Enter confirma; pelo teclado, o foco fica no botão', async ({ jogo }) => {
    await pegar(jogo, false);
    const girar = botao(jogo, 'Girar');
    await girar.click();
    expect(await lugar(jogo)).toEqual([1, 0, 'oeste']);
    await expect(jogo.locator('.canto')).toBeFocused();
    await girar.focus();
    for (let i = 0; i < 3; i++) await jogo.keyboard.press('Enter');
    expect(await lugar(jogo)).toEqual([1, 0, 'sul']);
    await expect(girar).toBeFocused();
    await girar.click();
    await jogo.keyboard.press('Enter');
    expect(await situacao(jogo)).toMatchObject({ modo: 'construcao', lugar: [1, 0, 'oeste'] });
  });

  test('sair por Esc ou botão direito com uma tecla de andar pressionada não faz andar', async ({ jogo }) => {
    const { x } = await estado(jogo);
    for (const sair of [
      () => jogo.keyboard.press('Escape'),
      () => jogo.mouse.click(700, 500, { button: 'right' }),
    ]) {
      await jogo.keyboard.press('b');
      await jogo.keyboard.down('KeyD');
      await sair();
      expect(await modo(jogo)).toBe('normal');
      await jogo.keyboard.down('KeyD'); // repetição do sistema
      await tempoDeJogo(jogo, 250);
      expect((await estado(jogo)).x).toBe(x);
      await jogo.keyboard.up('KeyD');
    }
  });

  test('girar no meio do arraste não faz o móvel saltar', async ({ jogo }) => {
    await pegar(jogo, false);
    const { x, y, celula } = await movel(jogo);
    await jogo.mouse.move(x, y);
    await jogo.mouse.down();
    await jogo.mouse.move(x + celula * 6, y + celula * 4, { steps: 3 });
    await expect.poll(() => lugar(jogo)).toEqual([7, 4, 'sul']);
    await jogo.keyboard.press('r');
    await jogo.mouse.move(x + celula * 6 + 2, y + celula * 4);
    await tempoDeJogo(jogo, 100);
    expect(await lugar(jogo)).toEqual([7, 4, 'oeste']);
    await jogo.mouse.move(x + celula * 7, y + celula * 4, { steps: 2 });
    await expect.poll(() => lugar(jogo)).toEqual([8, 4, 'oeste']);
    await jogo.mouse.up();
  });

  test('todo o fluxo funciona só com o teclado, com o foco no lugar certo', async ({ jogo }) => {
    const foco = () =>
      jogo.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!.trim());
    const antes = await estado(jogo);
    await jogo.keyboard.press('b');
    expect(await foco()).toBe('Sair da construção');
    await expect(jogo.locator('.anuncio')).toHaveText('Construção ligada. 1 móvel na garagem.');
    for (let i = 0; i < 6 && (await foco()) !== 'Kit de computador básico'; i++) await jogo.keyboard.press('Tab');
    await jogo.keyboard.press('Enter');
    expect(await foco()).toBe('Mover');
    await jogo.keyboard.down('Enter'); // segurar não pode já confirmar
    await jogo.keyboard.down('Enter');
    await jogo.keyboard.up('Enter');
    expect(await modo(jogo)).toBe('movendo');
    expect(await foco()).toBe('Posicionar móvel');

    for (const tecla of ['KeyD', 'ArrowRight', 'KeyS', 'KeyS', 'ArrowDown', 'KeyR']) await jogo.keyboard.press(tecla);
    expect(await lugar(jogo)).toEqual([3, 3, 'oeste']);
    await expect(jogo.locator('.anuncio')).toHaveText('Frente para a esquerda. Pode ficar aqui.');
    await jogo.keyboard.press('Enter');
    expect(await situacao(jogo)).toMatchObject({ modo: 'construcao', lugar: [3, 3, 'oeste'] });
    expect(await foco()).toBe('Kit de computador básico');
    await jogo.keyboard.press('b');
    expect(await foco()).toBe('Construir');
    const depois = await estado(jogo);
    expect([depois.x, depois.y]).toEqual([antes.x, antes.y]);
  });

  test('com zoom, mover com as setas mantém a base à vista', async ({ jogo }) => {
    await jogo.keyboard.press('b');
    await jogo.mouse.move(300, 160);
    await jogo.mouse.wheel(0, -900);
    await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeGreaterThan(2.5);
    await jogo.locator('.movel').focus();
    await jogo.keyboard.press('Enter');
    await jogo.keyboard.press('Enter');
    for (let i = 0; i < 9; i++) await jogo.keyboard.press('ArrowRight');
    expect(await lugar(jogo)).toEqual([10, 0, 'sul']);
    await expect.poll(async () => (await movel(jogo)).x).toBeLessThan(1366 - 58);

    // Selecionar pelo Tab um móvel que está fora da tela também o traz de volta.
    await jogo.keyboard.press('Escape');
    await jogo.keyboard.press('Escape');
    await jogo.evaluate(() => window.__jogo.cena.camera.deslocar(5000, 5000));
    await expect.poll(async () => (await movel(jogo)).x).toBeLessThan(0);
    await jogo.locator('.movel').focus();
    await jogo.keyboard.press('Enter');
    await expect.poll(async () => (await movel(jogo)).x).toBeGreaterThan(12);
    await expect(botao(jogo, 'Mover')).toBeFocused();
  });

  test('teclas de andar seguradas não valem ao entrar nem ao sair', async ({ jogo }) => {
    await jogo.keyboard.down('KeyD');
    await expect.poll(async () => (await estado(jogo)).x).toBeGreaterThan(265);
    await jogo.keyboard.press('b');
    await expect.poll(async () => (await estado(jogo)).animacao).toBe('parado-2');
    const { x } = await estado(jogo);
    await jogo.keyboard.down('KeyD'); // repetição do sistema
    await jogo.keyboard.press('b');
    await jogo.keyboard.down('KeyD');
    await tempoDeJogo(jogo, 150);
    expect((await estado(jogo)).x).toBe(x);
    await jogo.keyboard.up('KeyD');
    await jogo.keyboard.down('KeyD');
    await expect.poll(async () => (await estado(jogo)).x).toBeGreaterThan(x);
  });

  test('Esc fecha o painel Controles antes de sair da construção; a HUD não abre o menu do navegador', async ({ jogo }) => {
    await jogo.keyboard.press('b');
    await jogo.keyboard.press('h');
    await jogo.keyboard.press('Escape');
    await expect(jogo.locator('#controles')).toBeHidden();
    expect(await modo(jogo)).toBe('construcao');

    await jogo.evaluate(() =>
      window.addEventListener('contextmenu', (e) => {
        document.body.dataset.menu = String(e.defaultPrevented);
      }),
    );
    await jogo.locator('.canto').click({ button: 'right' });
    await expect(jogo.locator('body')).toHaveAttribute('data-menu', 'true');
    expect(await modo(jogo)).toBe('construcao');
  });
});

test.describe('dedos', () => {
  test.skip(({ hasTouch }) => !hasTouch);

  test('a pinça no meio do arraste deixa o móvel na última célula e muda só a câmera', async ({ jogo }) => {
    await pegar(jogo, true);
    await arrastar(jogo, 5, 3, true);
    const toque = await dedos(jogo);
    const { x, y, celula } = await movel(jogo);
    const { vista } = await estado(jogo);
    const a = { x: x + celula, y, id: 1 };
    await toque('touchStart', [{ x, y, id: 1 }]);
    await toque('touchMove', [a]);
    await expect.poll(() => lugar(jogo)).toEqual([7, 3, 'sul']);
    await toque('touchStart', [a, { x: a.x + 60, y, id: 2 }]);
    await toque('touchMove', [{ ...a, x: a.x - 30 }, { x: a.x + 90, y, id: 2 }]);
    await expect.poll(async () => (await estado(jogo)).vista.zoom / vista.zoom).toBeCloseTo(2, 1);
    await toque('touchEnd', [{ x: a.x + 90, y, id: 2 }]); // o dedo que sobra continua na câmera
    await toque('touchMove', [{ ...a, x: a.x - 90 }]);
    await toque('touchEnd', []);
    expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', lugar: [7, 3, 'sul'] });
  });

  test('um dedo gira enquanto o outro segura o móvel', async ({ jogo }) => {
    await pegar(jogo, true);
    const toque = await dedos(jogo);
    const { x, y, celula } = await movel(jogo);
    const segurando = { x: x + celula * 5, y: y + celula * 3, id: 1 };
    await toque('touchStart', [{ x, y, id: 1 }]);
    await toque('touchMove', [segurando]);
    await expect.poll(() => lugar(jogo)).toEqual([6, 3, 'sul']);
    const b = (await botao(jogo, 'Girar').boundingBox())!;
    const segundo = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 };
    await toque('touchStart', [segurando, segundo]);
    await toque('touchEnd', [segundo]);
    await expect.poll(() => lugar(jogo)).toEqual([6, 3, 'oeste']);
    await toque('touchMove', [{ ...segurando, x: segurando.x + celula }]);
    await expect.poll(() => lugar(jogo)).toEqual([7, 3, 'oeste']);
    await toque('touchEnd', []);
    expect(await modo(jogo)).toBe('movendo');
  });

  test('girar com outro dedo antes de o arraste começar não faz o móvel saltar', async ({ jogo }) => {
    await pegar(jogo, true);
    const toque = await dedos(jogo);
    const { x, y } = await movel(jogo);
    const b = (await botao(jogo, 'Girar').boundingBox())!;
    const segundo = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 };
    await toque('touchStart', [{ x, y, id: 1 }]);
    await toque('touchStart', [{ x, y, id: 1 }, segundo]);
    await toque('touchEnd', [segundo]);
    await expect.poll(() => lugar(jogo)).toEqual([1, 0, 'oeste']);
    await toque('touchMove', [{ x: x + 10, y, id: 1 }]);
    await toque('touchEnd', []);
    expect(await lugar(jogo)).toEqual([1, 0, 'oeste']);
  });

  test('o direcional some e não anda sozinho ao voltar', async ({ jogo }) => {
    const direcional = jogo.locator('.joystick');
    const c = (await direcional.boundingBox())!;
    const toque = await dedos(jogo);
    const dedo = { x: c.x + c.width - 10, y: c.y + c.height / 2, id: 1 };
    await toque('touchStart', [dedo]);
    await expect.poll(async () => (await estado(jogo)).x).toBeGreaterThan(262);
    await jogo.keyboard.press('b');
    await expect(direcional).toBeHidden();
    await toque('touchEnd', []);
    const { x } = await estado(jogo);
    await jogo.keyboard.press('b');
    await expect(direcional).toBeVisible();
    await tempoDeJogo(jogo, 100);
    expect((await estado(jogo)).x).toBe(x);
  });
});
