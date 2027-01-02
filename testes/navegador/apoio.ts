import { expect, test as base, type Page } from '@playwright/test';
import type { CenaGaragem } from '../../src/garagem/cena-garagem';
import type { Rotacao } from '../../src/regras/construcao';
import type { Partida } from '../../src/regras/partida';
import type { TrabalhoAtual, Trabalhos } from '../../src/regras/trabalhos';

declare global {
  interface Window {
    __jogo: { cena: CenaGaragem; desproteger(): void };
  }
}

/**
 * Desenha um quadro a cada quatro. Sem placa de vídeo, desenhar é quase todo o custo
 * de um quadro, e cada comando do teste espera por ele. A lógica roda em todos.
 */
function desenharMenos(): void {
  const { renderer, scene } = window.__jogo.cena.game;
  let quadro = 0;
  const as1de4 = <T extends unknown[]>(desenhar: (...args: T) => void) => (...args: T): void => {
    if (quadro % 4 === 0) desenhar(...args);
  };
  const terminar = as1de4(renderer.postRender.bind(renderer));
  renderer.preRender = as1de4(renderer.preRender.bind(renderer));
  scene.render = as1de4(scene.render.bind(scene));
  renderer.postRender = () => {
    terminar();
    quadro++;
  };
}

/** Abre o jogo e reprova o teste se aparecer qualquer erro no console. */
export const test = base.extend<{ jogo: Page; comKit: boolean }>({
  /** A maioria dos testes usa um kit já colocado. A partida de verdade começa sem ele. */
  comKit: [true, { option: true }],
  jogo: async ({ page, comKit }, use) => {
    const erros: string[] = [];
    page.on('pageerror', (e) => erros.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') erros.push(m.text());
    });
    await page.goto('/');
    await page.waitForFunction(() => window.__jogo?.cena?.camera !== undefined);
    await page.evaluate(desenharMenos);
    // Com algum tempo passado, para não ser o começo de uma partida, com os seus avisos.
    if (comKit) await preparar(page, [[1, 0, 'sul']], { tempo: 1 });
    await use(page);
    expect(erros).toEqual([]);
  },
});
export { expect };

type Lugar = { x: number; y: number };
type Ponto = Lugar & { id: number };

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

/** Um clique ou toque direto no navegador, sem as esperas do Playwright. */
export async function toqueRapido(page: Page, comDedo: boolean) {
  const cdp = await page.context().newCDPSession(page);
  return async (p: Lugar, clickCount = 1) => {
    if (!comDedo) {
      await Promise.all((['mousePressed', 'mouseReleased'] as const).map((type) =>
        cdp.send('Input.dispatchMouseEvent', { type, ...p, button: 'left', clickCount })));
      return;
    }
    await Promise.all([
      cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] }),
      cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    ]);
    await page.waitForTimeout(60); // o clique de um toque só chega um pouco depois
  };
}

/**
 * Cliques ou toques seguidos. Sem desenhar, para a lentidão da máquina de teste
 * não afastar um do outro.
 */
export async function seguidos(page: Page, comDedo: boolean, ...pontos: Lugar[]) {
  const toque = await toqueRapido(page, comDedo);
  await semQuadros(page, async () => {
    for (const [i, p] of pontos.entries()) await toque(p, i + 1);
  });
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

export type Kit = [coluna: number, linha: number, rotacao: Rotacao];

/**
 * Recomeça com a partida já no ponto que interessa ao teste, e espera a cena nova
 * ser desenhada: antes disso, a câmera do Phaser não converte pontos da tela.
 */
export const preparar = (page: Page, kits: Kit[] = [], mudancas: Partial<Partida> = {}) =>
  page.evaluate(async ({ kits, mudancas, trabalhos }) => {
    const { cena } = window.__jogo;
    const antiga = cena.loja;
    const objetos = kits.map(([coluna, linha, rotacao], i) => ({ id: i + 1, tipo: 'kit-basico' as const, coluna, linha, rotacao }));
    cena.scene.restart({ partida: { ...cena.partida, trabalhos, ...mudancas, objetos } });
    while (cena.loja === antiga || cena.cameras.main.worldView.width === 0) await new Promise(requestAnimationFrame);
  }, { kits, mudancas, trabalhos: semOfertas() }); // sem sorteios, a não ser que o teste os peça

/** Sem nada na lista, e sem nada a caminho dela. */
export const semOfertas = (): Trabalhos =>
  ({ semente: 1, proximaOferta: Number.MAX_SAFE_INTEGER, ultimoId: 9, ofertas: [], atual: null });
/** Um trabalho de R$ 60 e 6 minutos já aceito, em pausa, com 3 semanas de prazo. */
export const aceito = (mudancas: Partial<TrabalhoAtual> = {}): Trabalhos => ({
  ...semOfertas(),
  atual: { trabalho: 'mecanica-luta', paga: 60_00, total: 360_000, vence: 900_000, feito: 0, trabalhando: null, ...mudancas },
});

/** Faz passar `ms` de jogo na hora, pelo mesmo `update` de cada quadro, para não esperar um aviso sumir. */
export const passar = (page: Page, ms: number) =>
  page.evaluate((ms) => {
    for (; ms > 0; ms -= 100) window.__jogo.cena.update(0, Math.min(ms, 100));
  }, ms);

export const botao = (page: Page, nome: string | RegExp) =>
  page.getByRole('button', { name: nome, exact: typeof nome === 'string' });
/** Espera de verdade a proteção contra toque repetido acabar, sem tocar em nada. */
export async function esperarProtecao(page: Page) {
  const fim = await page.evaluate(() => performance.now() + 400);
  await page.waitForFunction((t) => performance.now() >= t, fim, { polling: 20 });
}
/** Faz de conta que ela já acabou, como para um jogador sem pressa. */
export const semProtecao = (page: Page) => page.evaluate(() => window.__jogo.desproteger());

/** Aciona o botão, como um jogador sem pressa. */
export async function acionar(page: Page, nome: string | RegExp) {
  await expect(botao(page, nome)).toBeVisible();
  // Direto no ponto e sem desenhar: `click` e `tap` esperam vários quadros, lentos na máquina de teste.
  await semQuadros(page, async () => {
    await semProtecao(page);
    const p = await centro(page, nome);
    if (test.info().project.use.hasTouch) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
  });
}
export async function centro(page: Page, nome: string | RegExp) {
  const b = (await botao(page, nome).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
export async function teclar(page: Page, tecla: string, vezes = 1) {
  await semQuadros(page, async () => {
    await semProtecao(page);
    await Promise.all(Array.from({ length: vezes }, () => page.keyboard.press(tecla)));
  });
}
