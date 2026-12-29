import { estado, expect, garagemInteiraVisivel, test } from './apoio';

test('começa no centro, com a garagem inteira visível e o dinheiro na tela', async ({ jogo }) => {
  const s = await estado(jogo);
  expect([s.x, s.y]).toEqual([256, 160]);
  expect(s.animacao).toBe('parado-0');
  expect(await garagemInteiraVisivel(jogo)).toBe(true);
  await expect(jogo.locator('.dinheiro strong')).toHaveText(/R\$\s1\.000/);
});

test('botões da câmera aproximam, afastam, respeitam o limite e recentralizam', async ({ jogo }) => {
  const inicial = (await estado(jogo)).vista;
  const mais = jogo.getByRole('button', { name: 'Aproximar' });
  const menos = jogo.getByRole('button', { name: 'Afastar' });
  await mais.click();
  await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeCloseTo(inicial.zoom * 1.3, 2);
  for (let i = 0; i < 12 && (await mais.isEnabled()); i++) await mais.click();
  await expect(mais).toBeDisabled();
  await expect(menos).toBeEnabled();
  await jogo.getByRole('button', { name: 'Ver a garagem toda' }).click();
  await expect.poll(async () => (await estado(jogo)).vista).toEqual(inicial);
  await menos.click();
  await menos.click();
  await expect(menos).toBeDisabled();
});

test('o painel de controles abre e fecha', async ({ jogo }) => {
  const painel = jogo.locator('#controles');
  const botao = jogo.getByRole('button', { name: 'Controles' });
  await expect(painel).toBeHidden();
  await botao.click();
  await expect(painel).toBeVisible();
  await botao.click();
  await expect(painel).toBeHidden();
});

test('mudar o tamanho da tela reenquadra e nenhum controle fica cortado ou sobreposto', async ({ jogo }, info) => {
  test.skip(info.project.name === 'celular-deitado', 'o projeto celular já percorre os mesmos tamanhos');
  for (const [width, height] of [[1920, 950], [1024, 768], [844, 390], [640, 360], [390, 760], [320, 568]]) {
    await jogo.setViewportSize({ width: width!, height: height! });
    await expect
      .poll(() => jogo.evaluate(() => window.__jogo.cena.scale.displaySize.width))
      .toBeCloseTo(width!, 0);
    await expect.poll(() => garagemInteiraVisivel(jogo)).toBe(true);
    const caixas = await jogo.evaluate(() =>
      [...document.querySelectorAll('.dinheiro, .ajuda, .abrir-loja, .construir, .camera, .joystick')]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 0)
        .map((r) => ({ x: r.x, y: r.y, r: r.right, b: r.bottom })),
    );
    for (const [i, a] of caixas.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.r <= width! && a.b <= height!).toBe(true);
      for (const b of caixas.slice(i + 1)) {
        expect(a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y).toBe(false);
      }
    }
  }
});

test('a velocidade segue o relógio real, mesmo com FPS baixo', async ({ jogo }) => {
  await jogo.keyboard.down('KeyA');
  const velocidade = await jogo.evaluate(
    () =>
      new Promise<number>((resolver) => {
        const { cena } = window.__jogo;
        let inicio: number | undefined;
        let anterior = 0;
        let passou = 0;
        const medir = () => {
          // O relógio do navegador, e não o tempo que o Phaser informa, que é o que se confere.
          const agora = cena.game.loop.now;
          const { x } = cena.personagem.posicao;
          if (inicio === undefined) inicio = x;
          else passou += Math.min(agora - anterior, 100); // o jogo limita o quadro a 100 ms
          anterior = agora;
          if (passou < 1000) return;
          cena.events.off('postupdate', medir);
          resolver(((inicio - x) / passou) * 1000);
        };
        cena.events.on('postupdate', medir);
      }),
  );
  expect(velocidade).toBeGreaterThan(110);
  expect(velocidade).toBeLessThan(130);
});

for (const escala of [1, 1.5]) {
  test.describe(`tela com escala ${escala}`, () => {
    test.use({ deviceScaleFactor: escala });
    test.skip(({ hasTouch }) => hasTouch, 'os projetos de celular já usam outra escala');

    test('o canvas acompanha a janela e o clique cai no ponto desenhado', async ({ jogo }) => {
      for (const [width, height] of [[1000, 600], [700, 500], [1200, 700], [1200, 620], [1366, 650]] as const) {
        await jogo.setViewportSize({ width, height });
        await expect
          .poll(() => jogo.evaluate(() => {
            const { x, y, width, height } = document.querySelector('canvas')!.getBoundingClientRect();
            return [x, y, Math.round(width), Math.round(height)];
          }))
          .toEqual([0, 0, width, height]);
        const mundo = { x: 400, y: 250 };
        const p = await jogo.evaluate(({ x, y }) => {
          const canvas = document.querySelector('canvas')!;
          const r = canvas.getBoundingClientRect();
          const c = window.__jogo.cena.camera.paraTela({ x, y, largura: 0, altura: 0 });
          return { x: (c.x * r.width) / canvas.width, y: (c.y * r.height) / canvas.height };
        }, mundo);
        await jogo.mouse.click(p.x, p.y);
        const ponto = await jogo.evaluate(() => {
          const e = window.__jogo.cena.andar.modo.estado;
          return e.tipo === 'destino' ? e.ponto : null;
        });
        expect(Math.hypot(ponto!.x - mundo.x, ponto!.y - mundo.y)).toBeLessThan(2);
        await jogo.keyboard.press('Escape');
      }
    });
  });
}
