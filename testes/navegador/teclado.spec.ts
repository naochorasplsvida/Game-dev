import { estado, expect, garagemInteiraVisivel, semQuadros, tempoDeJogo, test } from './apoio';

const CASOS = [
  { teclas: ['KeyW'], direcao: 'norte', linha: 4, dx: 0, dy: -1 },
  { teclas: ['KeyW', 'KeyD'], direcao: 'nordeste', linha: 3, dx: 1, dy: -1 },
  { teclas: ['ArrowRight'], direcao: 'leste', linha: 2, dx: 1, dy: 0 },
  { teclas: ['ArrowDown', 'ArrowRight'], direcao: 'sudeste', linha: 1, dx: 1, dy: 1 },
  { teclas: ['KeyS'], direcao: 'sul', linha: 0, dx: 0, dy: 1 },
  { teclas: ['KeyS', 'KeyA'], direcao: 'sudoeste', linha: 1, dx: -1, dy: 1 },
  { teclas: ['ArrowLeft'], direcao: 'oeste', linha: 2, dx: -1, dy: 0 },
  { teclas: ['ArrowUp', 'ArrowLeft'], direcao: 'noroeste', linha: 3, dx: -1, dy: -1 },
];

for (const c of CASOS) {
  test(`anda para ${c.direcao}, anima e para olhando para lá`, async ({ jogo }) => {
    const antes = await estado(jogo);
    for (const t of c.teclas) await jogo.keyboard.down(t);
    await tempoDeJogo(jogo, 350);
    const durante = await estado(jogo);
    // Juntas: com a máquina ocupada, o intervalo entre as duas passaria da tolerância da diagonal.
    await semQuadros(jogo, async () => {
      for (const t of c.teclas) await jogo.keyboard.up(t);
    });
    await tempoDeJogo(jogo, 80);
    const depois = await estado(jogo);

    expect(Math.sign(Math.round(durante.x - antes.x))).toBe(c.dx);
    expect(Math.sign(Math.round(durante.y - antes.y))).toBe(c.dy);
    expect(durante.animacao).toBe(`andar-${c.linha}`);
    expect(depois.animacao).toBe(`parado-${c.linha}`);
    expect(depois.direcao).toBe(c.direcao);
    expect(depois.espelhado).toBe(c.dx < 0);
  });
}

test('as paredes e a quina seguram o personagem, que para de caminhar', async ({ jogo }) => {
  await jogo.keyboard.down('KeyD');
  await jogo.keyboard.down('KeyS');
  await expect.poll(async () => (await estado(jogo)).x, { timeout: 10_000 }).toBe(512 - 9);
  await expect.poll(async () => (await estado(jogo)).y, { timeout: 10_000 }).toBe(320 - 4);
  await tempoDeJogo(jogo, 300);
  const s = await estado(jogo);
  expect([s.x, s.y]).toEqual([503, 316]);
  expect(s.animacao).toBe('parado-1');
});

test('perder o foco da janela não deixa o personagem andando sozinho', async ({ jogo }) => {
  await jogo.keyboard.down('KeyA');
  await tempoDeJogo(jogo, 150);
  await jogo.evaluate(() => window.dispatchEvent(new Event('blur')));
  await tempoDeJogo(jogo, 80);
  const a = await estado(jogo);
  await tempoDeJogo(jogo, 200);
  expect((await estado(jogo)).x).toBe(a.x);
});

test('arrastar com o mouse move a câmera, não o personagem, e C recentraliza', async ({ jogo }) => {
  const antes = await estado(jogo);
  await jogo.mouse.move(600, 400);
  await jogo.mouse.down();
  await jogo.mouse.move(500, 340, { steps: 5 });
  await jogo.mouse.up();
  const depois = await estado(jogo);
  // Os primeiros 4 px, que separam o toque do arraste, não movem a câmera.
  const sobra = 1 - 4 / Math.hypot(100, 60);
  expect(depois.vista.x - antes.vista.x).toBeCloseTo((100 * sobra) / antes.vista.zoom, 1);
  expect(depois.vista.y - antes.vista.y).toBeCloseTo((60 * sobra) / antes.vista.zoom, 1);
  expect([depois.x, depois.y]).toEqual([antes.x, antes.y]);

  await jogo.mouse.move(700, 400); // sem botão pressionado nada muda
  expect((await estado(jogo)).vista).toEqual(depois.vista);

  await jogo.keyboard.press('c');
  await expect.poll(async () => (await estado(jogo)).vista).toEqual(antes.vista);
});

test('por mais que se arraste, a garagem continua na tela', async ({ jogo }) => {
  for (let i = 0; i < 4; i++) {
    await jogo.mouse.move(1300, 600);
    await jogo.mouse.down();
    await jogo.mouse.move(20, 20, { steps: 4 });
    await jogo.mouse.up();
  }
  const { vista } = await estado(jogo);
  expect([vista.x, vista.y]).toEqual([512, 320]);
});

test('a roda do mouse aproxima mantendo o ponto sob o cursor', async ({ jogo }) => {
  const ponto = () =>
    jogo.evaluate(() => {
      const p = window.__jogo.cena.cameras.main.getWorldPoint(800, 380);
      return { x: p.x, y: p.y };
    });
  const { vista } = await estado(jogo);
  const antes = await ponto();
  await jogo.mouse.move(800, 380);
  await jogo.mouse.wheel(0, -300);
  await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeGreaterThan(vista.zoom * 1.5);
  await tempoDeJogo(jogo, 400);
  const depois = await ponto();
  expect(Math.abs(depois.x - antes.x)).toBeLessThan(1);
  expect(Math.abs(depois.y - antes.y)).toBeLessThan(1);
  await jogo.mouse.wheel(0, 5000);
  await tempoDeJogo(jogo, 600);
  expect((await estado(jogo)).vista.zoom).toBeCloseTo(vista.zoom * 0.75, 2);
  expect(await garagemInteiraVisivel(jogo)).toBe(true);
});

test('digitar em um campo não anda nem aciona os atalhos', async ({ jogo }) => {
  await jogo.keyboard.press('Equal');
  await tempoDeJogo(jogo, 600);
  const antes = await estado(jogo);
  for (const campo of ['input', 'textarea', 'select', 'div']) {
    await jogo.evaluate((tag) => {
      const e = document.createElement(tag);
      e.id = 'campo-de-teste';
      if (tag === 'div') e.contentEditable = 'true';
      document.getElementById('hud')!.append(e);
      e.focus();
    }, campo);
    for (const tecla of ['KeyD', 'ArrowDown']) await jogo.keyboard.down(tecla);
    for (const tecla of ['c', 'h', '-']) await jogo.keyboard.press(tecla);
    await tempoDeJogo(jogo, 150);
    for (const tecla of ['KeyD', 'ArrowDown']) await jogo.keyboard.up(tecla);
    if (campo === 'input') await expect(jogo.locator('#campo-de-teste')).toHaveValue('dch-');
    await jogo.evaluate(() => document.getElementById('campo-de-teste')!.remove());
  }
  expect(await estado(jogo)).toEqual(antes);
  await expect(jogo.locator('#controles')).toBeHidden();

  await jogo.keyboard.down('KeyD');
  await expect.poll(async () => (await estado(jogo)).x).toBeGreaterThan(antes.x);
});

test('focar um campo com a tecla pressionada para o personagem', async ({ jogo }) => {
  await jogo.keyboard.down('KeyA');
  await tempoDeJogo(jogo, 150);
  await jogo.evaluate(() => {
    const e = document.createElement('input');
    document.getElementById('hud')!.append(e);
    e.focus();
  });
  await tempoDeJogo(jogo, 80);
  const a = await estado(jogo);
  await tempoDeJogo(jogo, 200);
  expect((await estado(jogo)).x).toBe(a.x);
});

test('no limite do zoom, o botão da câmera continua com o foco', async ({ jogo }) => {
  const mais = jogo.getByRole('button', { name: 'Aproximar' });
  await mais.focus();
  for (let i = 0; i < 6; i++) await jogo.keyboard.press('Enter');
  await expect(mais).toBeDisabled();
  // O navegador tira o foco no quadro seguinte, e a câmera ainda desliza até o limite.
  await tempoDeJogo(jogo, 600);
  await expect(mais).toBeFocused();
  const { vista } = await estado(jogo);
  await jogo.keyboard.press('Enter');
  await tempoDeJogo(jogo, 100);
  expect((await estado(jogo)).vista).toEqual(vista);
  await jogo.keyboard.press('Tab');
  await expect(jogo.getByRole('button', { name: 'Afastar' })).toBeFocused();
});
