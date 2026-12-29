import { expect, test as base, type Page } from '@playwright/test';
import type { CenaGaragem } from '../../src/garagem/cena-garagem';

declare global {
  interface Window {
    __jogo: { cena: CenaGaragem };
  }
}

/** Abre o jogo e reprova o teste se aparecer qualquer erro no console. */
export const test = base.extend<{ jogo: Page }>({
  jogo: async ({ page }, use) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') erros.push(m.text());
    });
    await page.goto('/');
    await page.waitForFunction(() => window.__jogo?.cena?.camera !== undefined);
    // A maioria dos testes usa um kit já colocado, mesmo quando a partida começar sem ele.
    await page.evaluate(async () => {
      const { cena } = window.__jogo;
      const { camera, partida } = cena;
      if (partida.objetos.length > 0) return;
      const objetos = [{ id: 1, tipo: 'kit-basico', coluna: 1, linha: 0, rotacao: 'sul' } as const];
      cena.scene.restart({ partida: { ...partida, objetos } });
      while (cena.camera === camera) await new Promise(requestAnimationFrame);
    });
    await use(page);
    expect(erros).toEqual([]);
  },
});
export { expect };

type Ponto = { x: number; y: number; id: number };

/** Envia toques reais, com quantos dedos for preciso. No `touchEnd`, os pontos são os que sobem; vazio, todos. */
export async function dedos(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (tipo: 'touchStart' | 'touchMove' | 'touchEnd', pontos: Ponto[]) =>
    cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: pontos });
}

/** Faz algo entre dois quadros do jogo, como acontece quando os eventos chegam juntos. */
export async function semQuadros(page: Page, acao: () => Promise<unknown>) {
  await page.evaluate(() => window.__jogo.cena.game.loop.sleep());
  await acao();
  await page.evaluate(() => window.__jogo.cena.game.loop.wake());
}

/**
 * Espera o jogo avançar, em ms, na conta que ele mesmo faz: um quadro nunca vale
 * mais de 100. Com a máquina ocupada, uma pausa fixa pode passar sem quadro algum.
 */
export async function tempoDeJogo(page: Page, ms: number) {
  await page.evaluate(
    (total) =>
      new Promise<void>((resolver) => {
        const { events } = window.__jogo.cena;
        let passou = 0;
        const contar = (_: number, delta: number) => {
          passou += Math.min(delta, 100);
          if (passou < total) return;
          events.off('postupdate', contar);
          resolver();
        };
        events.on('postupdate', contar);
      }),
    ms,
  );
}

export const estado = (page: Page) =>
  page.evaluate(() => {
    const { personagem, camera } = window.__jogo.cena;
    return {
      x: personagem.posicao.x,
      y: personagem.posicao.y,
      direcao: personagem.orientacao.atual,
      animacao: personagem.sprite.anims.currentAnim!.key,
      espelhado: personagem.sprite.flipX,
      vista: { ...camera.vista },
    };
  });

/** Vista completa: os quatro cantos da garagem (com paredes) dentro da tela. */
export async function garagemInteiraVisivel(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const v = window.__jogo.cena.cameras.main.worldView;
    return v.x <= -16 && v.y <= -96 && v.right >= 512 + 16 && v.bottom >= 320 + 16;
  });
}
