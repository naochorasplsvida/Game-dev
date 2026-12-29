import { estado, expect, test } from './apoio';

test('recomeçar várias vezes volta ao início, sem erros nem controles repetidos', async ({ jogo }) => {
  const avisos: string[] = [];
  jogo.on('console', (m) => {
    if (m.type() === 'warning' && /key|texture/i.test(m.text())) avisos.push(m.text());
  });
  const medir = () =>
    jogo.evaluate(() => {
      const { cena } = window.__jogo;
      return { objetos: cena.children.length, ouvintes: cena.scale.listenerCount('resize') };
    });
  const inicial = await estado(jogo);
  const medidas = await medir();

  const novaPartida = await jogo.evaluate(() => JSON.stringify(window.__jogo.cena.partida));
  for (let i = 0; i < 4; i++) {
    await jogo.evaluate(async (json) => {
      const { cena } = window.__jogo;
      cena.personagem.posicao = { x: 60, y: 60 };
      const anterior = cena.camera;
      const partida = { ...JSON.parse(json), dinheiro: 700_00 };
      cena.scene.restart({ partida });
      while (cena.camera === anterior) await new Promise(requestAnimationFrame);
    }, novaPartida);
  }
  await expect.poll(() => estado(jogo)).toEqual(inicial);
  expect(await medir()).toEqual(medidas);
  await expect(jogo.locator('.dinheiro strong')).toHaveText(/R\$\s700/);

  // Só a câmera da cena atual responde ao canvas, e uma vez.
  const deslocamento = await jogo.evaluate(async () => {
    const { cena } = window.__jogo;
    const antiga = cena.camera;
    const vistaAntiga = { ...antiga.vista };
    cena.scene.restart();
    while (cena.camera === antiga) await new Promise(requestAnimationFrame);
    let toques = 0;
    cena.camera.gestos = { aoTocar: () => toques++ };
    antiga.gestos = { aoTocar: () => (toques += 100) };
    const canvas = cena.game.canvas;
    canvas.setPointerCapture = () => {}; // ponteiros simulados não podem ser capturados
    const enviar = (tipo: string, x: number) =>
      canvas.dispatchEvent(new PointerEvent(tipo, { pointerId: 9, pointerType: 'mouse', clientX: x, clientY: 200 }));
    enviar('pointerdown', 200);
    enviar('pointerup', 200);
    enviar('pointerdown', 200);
    enviar('pointermove', 160);
    enviar('pointerup', 160);
    return {
      toques,
      antigaParada: JSON.stringify(antiga.vista) === JSON.stringify(vistaAntiga),
      pixels: ((cena.camera.vista.x - vistaAntiga.x) * vistaAntiga.zoom) / Math.min(devicePixelRatio, 3),
    };
  });
  expect(deslocamento.toques).toBe(1);
  expect(deslocamento.antigaParada).toBe(true);
  expect(deslocamento.pixels).toBeCloseTo(36, 1);

  const zoom = (await estado(jogo)).vista.zoom;
  await jogo.getByRole('button', { name: 'Aproximar' }).click();
  await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeCloseTo(zoom * 1.3, 2);

  // Depois de recomeçar, a cena ainda acompanha a janela e o personagem ainda anda.
  await jogo.keyboard.press('c');
  await jogo.setViewportSize({ width: 700, height: 500 });
  await expect.poll(async () => (await estado(jogo)).vista.zoom).not.toBeCloseTo(inicial.vista.zoom, 2);
  await jogo.keyboard.down('KeyD');
  await expect.poll(async () => (await estado(jogo)).x).toBeGreaterThan(inicial.x + 5);
  expect(avisos).toEqual([]);
});
