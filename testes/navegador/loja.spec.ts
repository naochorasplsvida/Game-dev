import type { Page } from '@playwright/test';
import type { Rotacao } from '../../src/regras/construcao';
import type { Partida } from '../../src/regras/partida';
import { dedos, estado, expect, seguidos, semQuadros, tempoDeJogo, test, toqueRapido } from './apoio';

test.use({ comKit: false });

type Kit = [coluna: number, linha: number, rotacao: Rotacao];
const TRES: Kit[] = [[1, 0, 'sul'], [5, 0, 'sul'], [9, 0, 'sul']];
const COMPRAR = 'Comprar Kit de computador básico por R$ 300';

/** Recomeça com a partida já no ponto que interessa ao teste. */
const preparar = (page: Page, kits: Kit[] = [], mudancas: Partial<Partida> = {}) =>
  page.evaluate(async ({ kits, mudancas }) => {
    const { cena } = window.__jogo;
    const antiga = cena.loja;
    const objetos = kits.map(([coluna, linha, rotacao], i) => ({ id: i + 1, tipo: 'kit-basico' as const, coluna, linha, rotacao }));
    cena.scene.restart({ partida: { ...cena.partida, ...mudancas, objetos } });
    while (cena.loja === antiga) await new Promise(requestAnimationFrame);
  }, { kits, mudancas });

const situacao = (page: Page) =>
  page.evaluate(() => {
    const { loja, construcao, partida, children } = window.__jogo.cena;
    const { estado } = construcao.modo;
    const imagens = children.list.filter((o) => o.type === 'Sprite') as Phaser.GameObjects.Sprite[];
    return {
      loja: loja.modo.estado.tipo,
      modo: estado.tipo,
      dinheiro: partida.dinheiro,
      estoque: partida.estoque['kit-basico'],
      kits: partida.objetos.length,
      desenhados: imagens.filter((s) => s.texture.key === 'kit-basico').length,
      previa: estado.tipo === 'movendo' ? [estado.previa.coluna, estado.previa.linha, estado.previa.rotacao] : null,
    };
  });
const INICIO = { loja: 'fechada', modo: 'normal', dinheiro: 1000_00, estoque: 5, kits: 0, desenhados: 0, previa: null };

const botao = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true });
const semProtecao = (page: Page) =>
  page.waitForFunction(() => !window.__jogo.protegido(), null, { polling: 20 });

/** Espera a proteção contra toque repetido acabar e aciona o botão, como um jogador sem pressa. */
async function acionar(page: Page, nome: string) {
  await expect(botao(page, nome)).toBeVisible();
  // Direto no ponto e sem desenhar: `click` e `tap` esperam vários quadros, lentos na máquina de teste.
  await semQuadros(page, async () => {
    await semProtecao(page);
    const p = await centro(page, nome);
    if (test.info().project.use.hasTouch) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
  });
}
async function centro(page: Page, nome: string) {
  const b = (await botao(page, nome).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
async function teclar(page: Page, tecla: string, vezes = 1) {
  await semQuadros(page, async () => {
    await semProtecao(page);
    await Promise.all(Array.from({ length: vezes }, () => page.keyboard.press(tecla)));
  });
}
async function comprar(page: Page) {
  for (const nome of ['Loja', COMPRAR, 'Confirmar compra']) await acionar(page, nome);
}

test('primeira compra, da garagem vazia ao móvel no lugar', async ({ jogo }) => {
  const loja = jogo.locator('.abrir-loja');
  expect(await situacao(jogo)).toEqual(INICIO);
  expect((await loja.boundingBox())!.width).toBe(84);
  await expect(jogo.locator('.dica')).toBeVisible();
  await expect(jogo.locator('.dica-loja')).toBeHidden();
  await jogo.keyboard.down('KeyD');
  await expect(jogo.locator('.dica-loja')).toBeVisible();
  await jogo.keyboard.up('KeyD');

  await acionar(jogo, 'Loja');
  await expect(jogo.getByRole('dialog', { name: 'Loja' })).toBeVisible();
  await expect(jogo.locator('.dica-loja')).toBeHidden();
  await expect(jogo.locator('.vitrine .estoque')).toHaveText('5 de 5');
  await expect(jogo.locator('.vitrine .reposicao')).toHaveText('Em 35 min de jogo');
  await expect(jogo.locator('.vitrine .componentes')).toHaveText('Mesa, monitor, mouse, teclado, gabinete e cadeira');
  await acionar(jogo, COMPRAR);
  await expect(jogo.locator('.vitrine .depois')).toHaveText(/Saldo depois da compra: R\$\s700/);
  expect(await situacao(jogo)).toEqual({ ...INICIO, loja: 'confirmando' });

  await acionar(jogo, 'Confirmar compra');
  expect(await situacao(jogo)).toMatchObject({ loja: 'fechada', modo: 'movendo', dinheiro: 700_00, estoque: 4, kits: 0, desenhados: 1 });
  await expect(jogo.locator('.dinheiro')).toHaveText(/R\$\s700/);
  await expect(jogo.locator('.dinheiro')).toHaveClass(/mudou/);
  await expect(jogo.locator('.anuncio')).toHaveText(/Compra feita\. Saldo: R\$\s700\. Escolha o lugar do Kit de computador básico\./);
  await expect(jogo.locator('.situacao > span')).toHaveText(/^Arraste /);
  await expect(botao(jogo, 'Sair da construção')).toBeHidden();
  await expect(loja).toBeHidden();

  await acionar(jogo, 'Girar');
  await expect(jogo.locator('.situacao')).toHaveText('Pode ficar aqui');
  const { previa } = await situacao(jogo);
  await acionar(jogo, 'Confirmar');
  expect(await situacao(jogo)).toEqual({ ...INICIO, dinheiro: 700_00, estoque: 4, kits: 1, desenhados: 1 });
  expect(await jogo.evaluate(() => {
    const [o] = window.__jogo.cena.partida.objetos;
    return [o!.coluna, o!.linha, o!.rotacao];
  })).toEqual(previa);
  await expect(jogo.locator('.aviso')).toHaveText('Móvel posicionado.');
  await expect.poll(async () => (await loja.boundingBox())!.width).toBe(46);
  await expect(jogo.locator('.dica-loja')).toBeHidden();
});

test('desistir devolve tudo, por cada caminho, e volta para onde o jogador estava', async ({ jogo }) => {
  await comprar(jogo);
  await acionar(jogo, 'Girar');
  const comprado = await situacao(jogo);
  const pergunta = jogo.locator('.pergunta');
  const direito = async () => {
    await semProtecao(jogo);
    const { width, height } = jogo.viewportSize()!;
    await jogo.mouse.click(width / 2, height / 3, { button: 'right' });
  };
  const caminhos = [() => teclar(jogo, 'Escape'), () => teclar(jogo, 'b'), direito];
  for (const perguntar of caminhos) {
    // O mesmo gesto abre e fecha a pergunta, sem mexer no móvel nem no dinheiro.
    await perguntar();
    await expect(pergunta).toBeVisible();
    await expect(pergunta).toContainText(/Você recebe R\$\s300 de volta\./);
    await teclar(jogo, 'r');
    await jogo.keyboard.press('ArrowLeft');
    expect(await situacao(jogo)).toEqual(comprado);
    await perguntar();
    await expect(pergunta).toBeHidden();
  }
  await teclar(jogo, 'Escape');
  await acionar(jogo, 'Continuar');
  expect(await situacao(jogo)).toEqual(comprado);

  await acionar(jogo, 'Desistir da compra');
  expect(await situacao(jogo)).toEqual(INICIO);
  await expect(jogo.locator('.aviso')).toHaveText(/Compra desfeita\. R\$\s300 devolvidos\./);
  await expect(jogo.locator('.anuncio')).toHaveText(/Compra desfeita\. Saldo: R\$\s1\.000\./);
  expect((await jogo.locator('.abrir-loja').boundingBox())!.width).toBe(84);

  // Pela pergunta, e a partir da construção.
  await acionar(jogo, 'Construir');
  await comprar(jogo);
  await teclar(jogo, 'Escape');
  await acionar(jogo, 'Desistir');
  expect(await situacao(jogo)).toEqual({ ...INICIO, modo: 'construcao' });
  await expect(jogo.locator('.canto')).toContainText(/Compra desfeita\. R\$\s300 devolvidos\./);
  await comprar(jogo);
  await acionar(jogo, 'Confirmar');
  expect(await situacao(jogo)).toMatchObject({ modo: 'construcao', kits: 1, dinheiro: 700_00 });
});

test('toque duplo em cada passo vale por um', async ({ jogo, hasTouch }) => {
  const duplo = async (nome: string) => {
    await semProtecao(jogo);
    await expect(botao(jogo, nome)).toBeVisible();
    const p = await centro(jogo, nome);
    await seguidos(jogo, hasTouch, p, p, p);
  };
  const passos: [string, Partial<typeof INICIO>][] = [
    ['Loja', { loja: 'consultando' }],
    ['Fechar a loja', INICIO],
    ['Loja', { loja: 'consultando' }],
    [COMPRAR, { loja: 'confirmando', dinheiro: 1000_00 }],
    ['Cancelar', { loja: 'consultando', dinheiro: 1000_00 }],
    [COMPRAR, { loja: 'confirmando', dinheiro: 1000_00 }],
    ['Confirmar compra', { loja: 'fechada', modo: 'movendo', dinheiro: 700_00, estoque: 4, kits: 0 }],
    ['Desistir da compra', INICIO],
  ];
  for (const [nome, depois] of passos) {
    await duplo(nome);
    expect(await situacao(jogo), nome).toMatchObject(depois);
  }
  await comprar(jogo);
  await teclar(jogo, 'Escape');
  await duplo('Continuar');
  expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', dinheiro: 700_00 });
  await duplo('Confirmar');
  expect(await situacao(jogo)).toEqual({ ...INICIO, dinheiro: 700_00, estoque: 4, kits: 1, desenhados: 1 });
  expect(await jogo.evaluate(() => window.__jogo.cena.andar.modo.estado.tipo)).toBe('livre');
});

test('sem saldo e esgotado dizem o motivo, não cobram, e o estoque volta com o tempo', async ({ jogo }) => {
  await preparar(jogo, TRES, { dinheiro: 100_00, estoque: { 'kit-basico': 2 } });
  const tentar = async (motivo: RegExp) => {
    await acionar(jogo, 'Loja');
    await expect(jogo.locator('.motivo')).toHaveText(motivo);
    await expect(botao(jogo, COMPRAR)).toHaveAttribute('aria-disabled', 'true');
    const antes = await situacao(jogo);
    await semProtecao(jogo);
    await botao(jogo, COMPRAR).click({ force: true });
    await expect(jogo.locator('.motivo')).toHaveClass(/recusado/);
    await expect(jogo.locator('.anuncio')).toHaveText(motivo);
    expect(await situacao(jogo)).toEqual(antes);
    await acionar(jogo, 'Fechar a loja');
  };
  await tentar(/^\s*Faltam R\$\s200\.?$/);
  // Sem saldo e sem estoque, vale o estoque.
  await jogo.evaluate(() => {
    const { partida } = window.__jogo.cena;
    partida.estoque['kit-basico'] = 0;
    partida.proximaReposicao = 12 * 60_000 - 100;
  });
  await tentar(/^\s*Esgotado\. Mais unidades em 12 min de jogo\.?$/);

  await jogo.evaluate(() => (window.__jogo.cena.partida.proximaReposicao = 1));
  await expect.poll(async () => (await situacao(jogo)).estoque).toBe(5);
  await acionar(jogo, 'Loja');
  await expect(jogo.locator('.vitrine .estoque')).toHaveText('5 de 5');
  await expect(jogo.locator('.vitrine .reposicao')).toHaveText('Em 35 min de jogo');
});

test('com a loja aberta, o tempo para e nenhum comando chega à garagem', async ({ jogo, hasTouch }) => {
  await preparar(jogo, TRES);
  const falta = () => jogo.evaluate(() => window.__jogo.cena.partida.proximaReposicao);
  const inicio = await falta();
  await expect.poll(falta).toBeLessThan(inicio - 100);

  // Andando, com Controles aberto e uma tecla segurada: tudo acaba ao abrir.
  await botao(jogo, 'Controles').click();
  await jogo.keyboard.down('KeyA');
  await tempoDeJogo(jogo, 50);
  await acionar(jogo, 'Loja');
  await expect(jogo.locator('#controles')).toBeHidden();
  await tempoDeJogo(jogo, 50);
  const antes = [await estado(jogo), await falta()];

  for (const tecla of ['a', 'b', 'r', 'c', 'h', '+', '-', 'ArrowUp']) await jogo.keyboard.press(tecla);
  const { width, height } = jogo.viewportSize()!;
  const [x, y] = [width / 2, height / 2];
  if (hasTouch) {
    const toque = await dedos(jogo);
    await toque('touchStart', [{ x, y, id: 1 }, { x: x + 40, y, id: 2 }]);
    await toque('touchMove', [{ x: x - 60, y: y + 50, id: 1 }, { x: x + 90, y, id: 2 }]);
    await toque('touchEnd', []);
  } else {
    await jogo.mouse.move(x, y);
    await jogo.mouse.wheel(0, -300);
    await jogo.mouse.down();
    await jogo.mouse.move(x + 90, y + 40, { steps: 3 });
    await jogo.mouse.up();
  }
  await tempoDeJogo(jogo, 300);
  expect([await estado(jogo), await falta()]).toEqual(antes);
  expect(await situacao(jogo)).toMatchObject({ loja: 'consultando', modo: 'normal' });
  await expect(jogo.locator('#controles')).toBeHidden();

  // A tecla segurada desde antes só vale depois de solta, e o tempo segue de onde parou.
  await teclar(jogo, 'l');
  expect((await situacao(jogo)).loja).toBe('fechada');
  await tempoDeJogo(jogo, 200);
  expect((await estado(jogo)).x).toBe((antes[0] as { x: number }).x);
  const depois = await falta();
  expect(depois).toBeLessThan(antes[1] as number);
  expect(depois).toBeGreaterThan((antes[1] as number) - 5000);

  await acionar(jogo, 'Construir');
  await tempoDeJogo(jogo, 50);
  const parado = await falta();
  await tempoDeJogo(jogo, 300);
  expect(await falta()).toBe(parado);
});

test('o tempo volta a correr depois da construção, de desistir e de colocar, pela conta do quadro', async ({ jogo }) => {
  /** Quanto a reposição avança em um quadro de 1 s: o tempo real, sem o limite de 100 ms do movimento. */
  const quadro = () => jogo.evaluate(() => {
    const { cena } = window.__jogo;
    const antes = cena.partida.proximaReposicao;
    cena.update(0, 1000);
    return antes - cena.partida.proximaReposicao;
  });
  expect(await quadro()).toBe(1000);
  await acionar(jogo, 'Construir');
  expect(await quadro()).toBe(0);
  await acionar(jogo, 'Sair da construção');
  expect(await quadro()).toBe(1000);
  await comprar(jogo);
  expect(await quadro()).toBe(0);
  await acionar(jogo, 'Desistir da compra');
  expect(await quadro()).toBe(1000);
  await comprar(jogo);
  await acionar(jogo, 'Confirmar');
  expect(await quadro()).toBe(1000);
});

test('encostar durante a proteção e soltar depois dela não compra', async ({ jogo, hasTouch }) => {
  await acionar(jogo, 'Loja');
  await acionar(jogo, COMPRAR);
  const p = await centro(jogo, 'Confirmar compra');
  await acionar(jogo, 'Cancelar');
  await jogo.evaluate(() => window.addEventListener('click', (e) => {
    // Só o do ponteiro: o Enter que muda de tela também gera um clique.
    if (e.detail > 0) document.body.dataset.clicou = 'sim';
  }, { capture: true }));
  if (!hasTouch) await jogo.mouse.move(p.x, p.y);
  const toque = await dedos(jogo);
  await semQuadros(jogo, async () => {
    await semProtecao(jogo);
    // O dedo encosta logo depois que Confirmar compra aparece, e só solta quando a proteção já passou.
    await Promise.all([
      jogo.keyboard.press('Enter'),
      hasTouch ? toque('touchStart', [{ ...p, id: 1 }]) : jogo.mouse.down(),
    ]);
    await semProtecao(jogo);
    if (hasTouch) await toque('touchEnd', []);
    else await jogo.mouse.up();
    await jogo.waitForFunction(() => document.body.dataset.clicou, null, { polling: 20 });
  });
  expect(await situacao(jogo)).toEqual({ ...INICIO, loja: 'confirmando' });
  // Depois da pausa, um toque isolado vale.
  await acionar(jogo, 'Confirmar compra');
  expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', dinheiro: 700_00 });
});

test('tocar ou apertar Enter sem parar avança um passo só, até o jogador fazer uma pausa', async ({ jogo, hasTouch }) => {
  /** Repete por bem mais do que a proteção de um toque só. */
  const semParar = (acao: () => Promise<unknown>) => semQuadros(jogo, async () => {
    await semProtecao(jogo);
    const fim = Date.now() + 1200;
    while (Date.now() < fim) await acao();
  });
  await acionar(jogo, 'Loja');
  await botao(jogo, COMPRAR).focus();
  await semParar(() => jogo.keyboard.press('Enter'));
  expect(await situacao(jogo)).toEqual({ ...INICIO, loja: 'confirmando' });
  await semParar(() => jogo.keyboard.press('Enter'));
  expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', dinheiro: 700_00, kits: 0 });
  await acionar(jogo, 'Desistir da compra');

  // No mesmo ponto da tela, Comprar vira Confirmar compra.
  await acionar(jogo, 'Loja');
  await acionar(jogo, COMPRAR);
  const p = await centro(jogo, 'Confirmar compra');
  await acionar(jogo, 'Cancelar');
  const toque = await toqueRapido(jogo, hasTouch);
  await semParar(() => toque(p));
  expect(await situacao(jogo)).toEqual({ ...INICIO, loja: 'confirmando' });
  await acionar(jogo, 'Confirmar compra');
  expect(await situacao(jogo)).toMatchObject({ modo: 'movendo', dinheiro: 700_00 });
});

test('abrir a loja solta a câmera e o direcional que estavam na mão', async ({ jogo, hasTouch }) => {
  const parado = async (mover: () => Promise<unknown>) => {
    const antes = await estado(jogo);
    await mover();
    await tempoDeJogo(jogo, 100);
    expect(await estado(jogo)).toEqual(antes);
  };
  if (!hasTouch) {
    await jogo.mouse.move(600, 300);
    await jogo.mouse.down();
    await jogo.mouse.move(640, 300, { steps: 4 });
    await teclar(jogo, 'l');
    await tempoDeJogo(jogo, 50);
    await parado(() => jogo.mouse.move(700, 350, { steps: 4 }));
    await teclar(jogo, 'l');
    await parado(() => jogo.mouse.move(640, 320, { steps: 4 }));
    await jogo.mouse.up();
    return;
  }
  const toque = await dedos(jogo);
  const b = (await jogo.locator('.joystick').boundingBox())!;
  const dedo = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 };
  const inicio = await estado(jogo);
  await toque('touchStart', [dedo]);
  await toque('touchMove', [{ ...dedo, x: dedo.x + 40 }]);
  await expect.poll(async () => (await estado(jogo)).x).toBeGreaterThan(inicio.x + 5);
  await teclar(jogo, 'l');
  await tempoDeJogo(jogo, 50);
  await parado(() => toque('touchMove', [{ ...dedo, x: dedo.x - 40 }]));
  await teclar(jogo, 'l');
  await parado(() => toque('touchMove', [{ ...dedo, x: dedo.x + 30 }]));
  await toque('touchEnd', []);
});

test('abrir a loja encerra o destino e a seleção, e recomeçar no meio não cobra nada', async ({ jogo, hasTouch }) => {
  const recomecar = () => jogo.evaluate(async () => {
    const { cena } = window.__jogo;
    const antiga = cena.loja;
    cena.scene.restart();
    while (cena.loja === antiga) await new Promise(requestAnimationFrame);
  });
  await preparar(jogo, TRES);
  const tocarNoKit = async () => {
    await semProtecao(jogo);
    const p = await jogo.evaluate(() => {
      const r = window.__jogo.cena.camera.paraTela({ x: 80, y: 20, largura: 0, altura: 0 });
      const d = Math.min(devicePixelRatio, 3);
      return { x: r.x / d, y: r.y / d };
    });
    if (hasTouch) await jogo.touchscreen.tap(p.x, p.y);
    else await jogo.mouse.click(p.x, p.y);
    await expect(jogo.locator('.contextual')).toBeVisible();
  };
  const contextual = jogo.locator('.contextual');
  await tocarNoKit();
  await expect(contextual).toHaveAttribute('aria-label', /, coluna 2, linha 1/);
  await acionar(jogo, 'Loja');
  await expect(contextual).toBeHidden();
  await acionar(jogo, COMPRAR);
  await recomecar();
  const inteira = { ...INICIO, kits: 3, desenhados: 3 };
  expect(await situacao(jogo)).toEqual(inteira);
  await expect(jogo.locator('.loja')).toBeHidden();

  await teclar(jogo, 'b');
  await tocarNoKit();
  await acionar(jogo, 'Loja');
  await expect(contextual).toBeHidden();
  await acionar(jogo, 'Fechar a loja');
  expect(await situacao(jogo)).toEqual({ ...inteira, modo: 'construcao' });

  await comprar(jogo);
  expect(await situacao(jogo)).toMatchObject({ dinheiro: 700_00, desenhados: 4 });
  await teclar(jogo, 'Escape');
  await recomecar();
  expect(await situacao(jogo)).toEqual(inteira);
  await expect(jogo.locator('.canto')).toBeHidden();
  await expect(jogo.locator('.dinheiro')).toHaveText(/R\$\s1\.000/);
  // Os botões respondem só à cena nova.
  await comprar(jogo);
  expect(await situacao(jogo)).toMatchObject({ dinheiro: 700_00, estoque: 4 });
});

test('com vários móveis, cada motivo aparece no caso certo e dá para andar até qualquer um', async ({ jogo }) => {
  const mover = (lugar: Kit) => jogo.evaluate(([coluna, linha, rotacao]) => {
    const { construcao } = window.__jogo.cena;
    const { modo } = construcao;
    while (modo.estado.tipo === 'movendo' && modo.estado.previa.rotacao !== rotacao) modo.girar();
    // Pela mesma tecla que o jogador usa, para a tela acompanhar.
    const tecla = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code }));
    for (let i = 0; i < 40 && modo.estado.tipo === 'movendo'; i++) {
      const { coluna: c, linha: l } = modo.estado.previa;
      if (c === coluna && l === linha) return;
      if (l !== linha) tecla(l < linha ? 'ArrowDown' : 'ArrowUp');
      else tecla(c < coluna ? 'ArrowRight' : 'ArrowLeft');
    }
  }, lugar);
  const texto = jogo.locator('.situacao > span');
  await preparar(jogo, [[1, 0, 'sul'], [5, 0, 'sul']]);
  await comprar(jogo);
  await mover([2, 0, 'sul']);
  await expect(texto).toHaveText('Ocupado por outro móvel');
  await mover([1, 2, 'sul']);
  await expect(texto).toHaveText('Bloqueia outro computador');
  await mover([9, 8, 'sul']);
  await expect(texto).toHaveText('Sem acesso ao computador');
  await expect(botao(jogo, 'Confirmar')).toHaveAttribute('aria-disabled', 'true');
  await mover([9, 0, 'sul']);
  await acionar(jogo, 'Confirmar');
  await expect(botao(jogo, 'Kit de computador básico, coluna 10, linha 1')).toBeAttached();

  // Escolhe o terceiro, e não o primeiro, e chega à frente dele.
  await semProtecao(jogo);
  await botao(jogo, 'Kit de computador básico, coluna 10, linha 1').dispatchEvent('click');
  await acionar(jogo, 'Andar até');
  await jogo.evaluate(() => {
    const { cena } = window.__jogo;
    for (let i = 0; i < 2000 && cena.andar.modo.estado.tipo === 'andando'; i++) cena.update(0, 1000 / 60);
  });
  expect(await estado(jogo)).toMatchObject({ x: 10.5 * 32, y: 2.5 * 32, direcao: 'norte' });

  // Garagem lotada: a compra não tem onde ficar, e desistir continua à mão.
  const lotada = await jogo.evaluate(() => {
    const { partida, construcao: { modo } } = window.__jogo.cena;
    for (;;) {
      partida.compraPendente = { tipo: 'kit-basico', preco: 0 };
      modo.colocarCompra();
      if (modo.estado.tipo !== 'movendo' || modo.estado.semLugar) break;
      modo.confirmar();
    }
    modo.voltar();
    return partida.objetos.map((o): [number, number, typeof o.rotacao] => [o.coluna, o.linha, o.rotacao]);
  });
  await preparar(jogo, lotada, { dinheiro: 1000_00, estoque: { 'kit-basico': 5 }, compraPendente: null });
  await comprar(jogo);
  await expect(texto).toHaveText('Não cabe na garagem');
  await acionar(jogo, 'Desistir da compra');
  expect(await situacao(jogo)).toMatchObject({ dinheiro: 1000_00, estoque: 5, kits: lotada.length });
});

const TAMANHOS: [largura: number, altura: number, projeto: string][] = [
  [320, 568, 'celular'], [568, 320, 'celular'], [390, 844, 'celular'], [844, 390, 'celular'],
  [768, 1024, 'celular'], [1366, 650, 'computador'], [1280, 720, 'computador'],
];
for (const [width, height, projeto] of TAMANHOS) test(`em ${width} x ${height}, a loja e a colocação cabem na tela, sem cortes`, async ({ jogo }, info) => {
  test.skip(info.project.name !== projeto);
  const problemas: string[] = [];
  const conferir = async (nome: string) => {
    problemas.push(...await jogo.evaluate(async (nome) => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      const erros: string[] = [];
      const visiveis = (seletor: string) => [...document.querySelectorAll<HTMLElement>(seletor)]
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible');
      const aberta = visiveis('.loja').length > 0;
      const partes = visiveis(aberta ? '.vitrine' : '.dinheiro, .ajuda, .abrir-loja, .construir, .camera, .canto, .joystick, .recado');
      const caixas = partes.map((e) => ({ e: e.className, r: e.getBoundingClientRect() }));
      for (const [i, { e, r }] of caixas.entries()) {
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) erros.push(`${nome}: ${e} fora da tela`);
        for (const { e: o, r: s } of caixas.slice(i + 1)) {
          if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top) erros.push(`${nome}: ${e} sobre ${o}`);
        }
      }
      // Nenhum texto sai do próprio elemento, com folga para a borda dos botões.
      for (const e of visiveis('.vitrine :is(button, h2, h3, p, dt, dd), .canto :is(button, p, h2), .dinheiro strong, .aviso')) {
        const trecho = document.createRange();
        trecho.selectNodeContents(e);
        const t = trecho.getBoundingClientRect();
        const r = e.getBoundingClientRect();
        const folga = e.tagName === 'BUTTON' && e.textContent!.trim() ? 4 : 0;
        if (t.left < r.left + folga - 0.5 || t.right > r.right - folga + 0.5) erros.push(`${nome}: "${e.textContent!.trim()}" cortado`);
      }
      if (aberta) {
        const painel = document.querySelector('.vitrine')!.getBoundingClientRect();
        const pe = document.querySelector('.vitrine footer')!.getBoundingClientRect();
        if (pe.bottom > painel.bottom + 0.5) erros.push(`${nome}: rodapé fora do painel`);
        // Estoque e reposição aparecem sem rolar.
        for (const e of visiveis('.vitrine :is(.estoque, .reposicao)')) {
          if (e.getBoundingClientRect().bottom > pe.top && innerWidth > innerHeight && innerHeight < 501) erros.push(`${nome}: ${e.className} escondido`);
        }
      }
      return erros;
    }, nome));
  };
  await jogo.setViewportSize({ width, height });
  await expect.poll(() => jogo.evaluate(() => window.__jogo.cena.scale.displaySize.width)).toBeCloseTo(width, 0);
  for (const dinheiro of [1000_00, 12_345_678_90]) {
    const nome = `R$ ${dinheiro / 100}`;
    await preparar(jogo, [], { dinheiro, estoque: { 'kit-basico': 5 }, proximaReposicao: 12 * 60_000 });
    await conferir(`${nome}, vazia`);
    await acionar(jogo, 'Loja');
    await conferir(`${nome}, consultando`);
    await acionar(jogo, COMPRAR);
    await conferir(`${nome}, confirmando`);
    await acionar(jogo, 'Confirmar compra');
    await conferir(`${nome}, colocando`);
    await teclar(jogo, 'Escape');
    await conferir(`${nome}, perguntando`);
    await acionar(jogo, 'Desistir');
    await conferir(`${nome}, aviso`);
    await jogo.evaluate((semSaldo) => {
      const { partida } = window.__jogo.cena;
      if (semSaldo) partida.dinheiro = 100_00;
      else partida.estoque['kit-basico'] = 0;
    }, dinheiro === 1000_00);
    await acionar(jogo, 'Loja');
    await conferir(`${nome}, bloqueada`);
  }
  expect(problemas).toEqual([]);
});

test.describe('teclado', () => {
  test.skip(({ hasTouch }) => hasTouch);

  test('a compra inteira só com o teclado, com o foco preso na loja', async ({ jogo }) => {
    const foco = () => jogo.evaluate(() => {
      const e = document.activeElement!;
      return (e.getAttribute('aria-label') ?? e.textContent!).replace(/\s+/g, ' ').trim();
    });
    await jogo.keyboard.press('l');
    expect(await foco()).toMatch(/^Kit de computador básico/);
    const voltas: string[] = [];
    for (let i = 0; i < 3; i++) {
      await jogo.keyboard.press('Tab');
      voltas.push(await foco());
    }
    expect(voltas).toEqual([COMPRAR, 'Fechar a loja', expect.stringMatching(/^Kit de computador básico/)]);
    await jogo.keyboard.press('Shift+Tab');
    await jogo.keyboard.press('Shift+Tab');
    expect(await foco()).toBe(COMPRAR);

    // Enter segurado avança um passo só.
    await semProtecao(jogo);
    await jogo.keyboard.down('Enter');
    await semProtecao(jogo);
    for (let i = 0; i < 3; i++) await jogo.keyboard.down('Enter');
    await jogo.keyboard.up('Enter');
    expect((await situacao(jogo)).loja).toBe('confirmando');
    expect(await foco()).toBe('Confirmar compra');
    await teclar(jogo, 'Escape');
    expect(await foco()).toBe(COMPRAR);
    await teclar(jogo, 'Enter');
    await teclar(jogo, 'Enter', 2); // o segundo vem cedo demais e não confirma o lugar
    expect(await foco()).toBe('Posicionar móvel');
    const { previa } = await situacao(jogo);
    expect((await situacao(jogo)).modo).toBe('movendo');

    await jogo.keyboard.press('ArrowRight');
    await jogo.keyboard.press('r');
    await teclar(jogo, 'Escape');
    expect(await foco()).toBe('Continuar');
    await teclar(jogo, 'Enter');
    expect(await foco()).toBe('Posicionar móvel');
    expect((await situacao(jogo)).previa).toEqual([Number(previa![0]) + 1, previa![1], 'oeste']);
    await teclar(jogo, 'Enter', 2); // o segundo não escolhe o móvel, que ganhou o foco
    expect(await situacao(jogo)).toMatchObject({ modo: 'normal', kits: 1, dinheiro: 700_00 });
    expect(await foco()).toBe('Kit de computador básico');
    expect(await jogo.evaluate(() => window.__jogo.cena.andar.modo.estado.tipo)).toBe('livre');

    await teclar(jogo, 'l');
    await teclar(jogo, 'l');
    expect(await foco()).toBe('Loja');
    // Em um movimento, L não faz nada.
    await teclar(jogo, 'l');
    await teclar(jogo, 'Tab');
    await teclar(jogo, 'Enter');
    await teclar(jogo, 'Enter');
    await jogo.keyboard.press('l');
    expect(await situacao(jogo)).toMatchObject({ loja: 'fechada', modo: 'movendo' });
  });

  test('o botão direito logo depois de a tela mudar é ignorado', async ({ jogo }) => {
    const pergunta = jogo.locator('.pergunta');
    const { width, height } = jogo.viewportSize()!;
    const p = [width / 2, height / 3] as const;
    await jogo.mouse.move(...p);
    const teclaEDireito = (tecla: string) => semQuadros(jogo, async () => {
      await semProtecao(jogo);
      await Promise.all([jogo.keyboard.press(tecla), jogo.mouse.click(...p, { button: 'right' })]);
    });
    await teclaEDireito('l');
    expect((await situacao(jogo)).loja).toBe('consultando');
    await botao(jogo, COMPRAR).focus();
    await teclar(jogo, 'Enter');
    await teclaEDireito('Enter');
    expect((await situacao(jogo)).modo).toBe('movendo');
    await expect(pergunta).toBeHidden();
    await semProtecao(jogo);
    await jogo.mouse.click(...p, { button: 'right' });
    await expect(pergunta).toBeVisible();
  });

  test('B no meio de um arraste pergunta e solta o móvel onde ele está', async ({ jogo }) => {
    await comprar(jogo);
    await semProtecao(jogo);
    const p = await jogo.evaluate(() => {
      const { camera, construcao: { modo } } = window.__jogo.cena;
      if (modo.estado.tipo !== 'movendo') throw new Error('sem compra para colocar');
      const { coluna, linha } = modo.estado.previa;
      const r = camera.paraTela({ x: coluna * 32 + 48, y: linha * 32 + 32, largura: 0, altura: 0 });
      return { x: r.x / devicePixelRatio, y: r.y / devicePixelRatio };
    });
    const previa = async () => (await situacao(jogo)).previa;
    const antes = await previa();
    await jogo.mouse.move(p.x, p.y);
    await jogo.mouse.down();
    await jogo.mouse.move(p.x + 60, p.y, { steps: 4 });
    await expect.poll(previa).not.toEqual(antes);
    await jogo.keyboard.press('b');
    await expect(jogo.locator('.pergunta')).toBeVisible();
    const solto = await previa();
    await jogo.mouse.move(p.x - 200, p.y, { steps: 5 });
    await tempoDeJogo(jogo, 100);
    expect(await previa()).toEqual(solto);
    // Continuar não devolve o móvel ao ponteiro que nunca foi solto.
    await teclar(jogo, 'b');
    await jogo.mouse.move(p.x - 150, p.y, { steps: 3 });
    await tempoDeJogo(jogo, 100);
    expect(await previa()).toEqual(solto);
    await jogo.mouse.up();
  });

  test('clicar fora do painel ou com o botão direito volta um nível', async ({ jogo }) => {
    const fora = async (button: 'left' | 'right') => {
      await semProtecao(jogo);
      await jogo.mouse.click(20, 300, { button });
      return (await situacao(jogo)).loja;
    };
    for (const button of ['left', 'right'] as const) {
      await acionar(jogo, 'Loja');
      await acionar(jogo, COMPRAR);
      expect([await fora(button), await fora(button)]).toEqual(['consultando', 'fechada']);
    }
    expect(await situacao(jogo)).toEqual(INICIO);
  });
});

test('dois dedos ao mesmo tempo em Confirmar compra e Cancelar valem por um', async ({ jogo, hasTouch }, info) => {
  test.skip(!hasTouch || info.project.name === 'celular-deitado');
  await acionar(jogo, 'Loja');
  await acionar(jogo, COMPRAR);
  await semProtecao(jogo);
  const confirmar = { ...await centro(jogo, 'Confirmar compra'), id: 1 };
  const cancelar = { ...await centro(jogo, 'Cancelar'), id: 2 };
  const toque = await dedos(jogo);
  // O segundo dedo sobe primeiro e cancela; o primeiro já não encontra a confirmação.
  await toque('touchStart', [confirmar]);
  await toque('touchStart', [confirmar, cancelar]);
  await toque('touchEnd', [cancelar]);
  await toque('touchEnd', []);
  await tempoDeJogo(jogo, 100);
  expect(await situacao(jogo)).toEqual({ ...INICIO, loja: 'consultando' });
});
