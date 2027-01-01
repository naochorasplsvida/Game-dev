import { CATALOGO, type Objeto } from '../regras/construcao';
import type { Vetor } from '../regras/geometria';

/** Peças usadas por mais de uma parte da HUD. */

export const icone = (desenho: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${desenho}</svg>`;

export const FECHAR = icone('<path d="M6 6l12 12M18 6 6 18"/>');
export const ALERTA = icone('<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>');
export const CERTO = icone('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
export const INFORMACAO = icone('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.1"/>');

export const nomeDe = (o: Objeto): string => CATALOGO[o.tipo].nome;

/** Nome para o leitor de tela, com o lugar quando há outro móvel igual. */
export const nomeLido = (o: Objeto, todos: readonly Objeto[]): string =>
  todos.some((outro) => outro.tipo === o.tipo && outro.id !== o.id)
    ? `${nomeDe(o)}, coluna ${o.coluna + 1}, linha ${o.linha + 1}`
    : nomeDe(o);

export function focar(alvo: HTMLElement | null): void {
  alvo?.focus({ preventScroll: true });
}

/*
 * Proteção contra o toque repetido. Quando um botão some ou a tela muda, o toque
 * seguinte pode ainda ser para o que estava ali. Só há uma proteção por vez.
 */

/** Por quanto tempo vale, em ms, contado até o começo do toque. Cada toque ignorado o renova. */
const PROTECAO = 400;
/** Até onde, em pixels CSS, um toque ainda é do botão que acabou de ser acionado. */
const FOLGA = 30;
/** `area` nula é a tela toda. */
let protecao: { area: DOMRect | null; folga: number; instante: number } = {
  area: null, folga: 0, instante: -Infinity,
};
/** Quando cada ponteiro encostou, pelo `timeStamp` do evento. */
const comecos = new Map<number, number>();
window.addEventListener('pointerdown', (e) => {
  if (e.isPrimary) comecos.clear();
  comecos.set(e.pointerId, e.timeStamp);
}, { capture: true });

/** A tela mudou: nenhum toque, clique ou Enter vale por um instante. */
export function protegerTudo(): void {
  protecao = { area: null, folga: 0, instante: performance.now() };
}

/** Chamar antes de esconder um botão que o jogador não acionou, mas pode estar prestes a tocar. */
export function vaiSumir(botao: HTMLElement): void {
  protecao = { area: botao.getBoundingClientRect(), folga: 0, instante: performance.now() };
}

/** Acaba com a proteção. Só para os testes, no lugar de esperar que ela termine. */
export function desproteger(): void {
  protecao.instante = -Infinity;
}

/** Diz se a tela toda está protegida agora. Só consulta. */
export function protegido(): boolean {
  return protecao.area === null && performance.now() - protecao.instante < PROTECAO;
}

/**
 * Diz se um toque, clique ou Enter que começou em `comeco` deve ser ignorado.
 * Cada ignorado renova o prazo: quem aperta sem parar só volta a agir depois de
 * uma pausa. Na garagem, `ponto` é o lugar do toque, em pixels CSS.
 */
export function deveIgnorar(comeco: number, ponto?: Vetor): boolean {
  const { area, folga, instante } = protecao;
  if (comeco - instante >= PROTECAO) return false;
  if (area) {
    if (!ponto) return false;
    const dx = Math.max(area.left - ponto.x, ponto.x - area.right, 0);
    const dy = Math.max(area.top - ponto.y, ponto.y - area.bottom, 0);
    if (Math.hypot(dx, dy) > folga) return false;
  }
  protecao = { area, folga, instante: performance.now() };
  return true;
}

/**
 * Liga um botão da HUD. O navegador só gera clique para o primeiro dedo; o
 * segundo, usado enquanto o outro segura a garagem, é tratado aqui.
 */
export function aoAcionar(botao: HTMLElement, acao: () => void): void {
  const acionar = (e: MouseEvent): void => {
    // Pelo teclado, `detail` é zero e não há ponteiro nem lugar na tela.
    const comPonteiro = e.type === 'pointerup' || e.detail > 0;
    const comeco = comPonteiro ? comecos.get((e as PointerEvent).pointerId) : undefined;
    if (deveIgnorar(comeco ?? e.timeStamp)) return;
    if (comPonteiro) {
      protecao = { area: new DOMRect(e.clientX, e.clientY), folga: FOLGA, instante: e.timeStamp };
    }
    acao();
  };
  botao.addEventListener('click', acionar);
  botao.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    const r = botao.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (dentro) acionar(e);
  });
}

/**
 * Liga uma tecla da tela, como as de número. Vale ao encostar, e não ao soltar,
 * para toques rápidos ou com dois dedos contarem todos. Não tira o foco do campo.
 */
export function aoTeclar(tecla: HTMLElement, acao: () => void): void {
  tecla.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && !deveIgnorar(e.timeStamp)) acao();
  });
  tecla.addEventListener('mousedown', (e) => e.preventDefault());
  tecla.addEventListener('click', (e) => {
    if (e.detail === 0 && !deveIgnorar(e.timeStamp)) acao(); // pelo teclado ou pelo leitor de tela
  });
}
