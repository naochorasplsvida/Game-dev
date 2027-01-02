import { CATALOGO, type Objeto } from '../regras/construcao';
import type { Vetor } from '../regras/geometria';
import { formatarDinheiro } from '../regras/partida';

/** Peças usadas por mais de uma parte da HUD. */

export const icone = (desenho: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${desenho}</svg>`;

export const FECHAR = icone('<path d="M6 6l12 12M18 6 6 18"/>');
export const ALERTA = icone('<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>');
export const CERTO = icone('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
export const INFORMACAO = icone('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.1"/>');

const SETA = icone('<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>');
export const CARRO = icone('<path d="M4 16.5V12l2-5.5h12l2 5.5v4.5zM4 12h16"/><path d="M6.5 16.5V19M17.5 16.5V19M7.5 14.3v.1M16.5 14.3v.1"/>');

/** O texto do botão que só fecha a HUD ao lado do chão, do computador ou do carro. */
export const SAIR = 'Sair';

/** De um saldo para outro. */
export const deParaHtml = (antes: number, depois: number): string =>
  `${formatarDinheiro(antes)} <span class="oculto">passa a</span>${SETA} ${formatarDinheiro(depois)}`;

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
 *
 * Repetido é o toque no mesmo lugar do último antes da mudança, e toda tecla. Cada
 * um renova o prazo: quem aperta sem parar só volta a agir depois de uma pausa. Um
 * toque em outro lugar já é outra intenção, e no máximo espera o primeiro prazo.
 */

/** Por quanto tempo vale, em ms, contado até o começo do toque. */
const PROTECAO = 400;
/** Até quando os repetidos renovam o prazo do que é fácil de desfazer: escolher um lugar ou um algarismo. */
const LIMITE = 1200;
/** Até onde, em pixels CSS, um toque ainda é no mesmo lugar. */
const FOLGA = 30;

interface Protecao {
  /** A tela toda mudou. Senão, só sumiu um botão, e os outros continuam valendo. */
  tela: boolean;
  /** O lugar do toque que ainda pode se repetir. Nulo se não houve toque. */
  area: DOMRect | null;
  folga: number;
  inicio: number;
  /** O último repetido, ou o início. */
  renovada: number;
}
const proteger = (tela: boolean, area: DOMRect | null, folga: number, inicio = performance.now()): Protecao =>
  ({ tela, area, folga, inicio, renovada: inicio });
let protecao = proteger(false, null, 0, -Infinity);

interface Comeco extends Vetor {
  instante: number;
}
/** Quando e onde cada ponteiro encostou, pelo `timeStamp` do evento. */
const comecos = new Map<number, Comeco>();
let ultimo: Comeco | null = null;
window.addEventListener('pointerdown', (e) => {
  if (e.isPrimary) comecos.clear();
  ultimo = { x: e.clientX, y: e.clientY, instante: e.timeStamp };
  comecos.set(e.pointerId, ultimo);
}, { capture: true });

/** A tela mudou: por um instante, só vale o que claramente não é um toque repetido. */
export function protegerTudo(): void {
  protecao = proteger(true, ultimo && new DOMRect(ultimo.x, ultimo.y), FOLGA);
}

/** Chamar antes de esconder um botão que o jogador não acionou, mas pode estar prestes a tocar. */
export function vaiSumir(botao: HTMLElement): void {
  protecao = proteger(false, botao.getBoundingClientRect(), 0);
}

/** Acaba com a proteção. Só para os testes, no lugar de esperar que ela termine. */
export function desproteger(): void {
  protecao = proteger(false, null, 0, -Infinity);
}

/** Diz se a tela toda está protegida agora. Só consulta. */
export function protegido(): boolean {
  return protecao.tela && performance.now() - protecao.renovada < PROTECAO;
}

/**
 * Diz se um toque, clique ou Enter que começou em `comeco` deve ser ignorado.
 * `ponto` é o lugar do toque, em pixels CSS; sem ele, é uma tecla. `reversivel` é
 * o que se desfaz sem custo: a garagem, as teclas de número e o botão que liga e desliga.
 */
export function deveIgnorar(comeco: number, ponto?: Vetor, reversivel = false): boolean {
  const { tela, area, folga, inicio, renovada } = protecao;
  if (!tela && !reversivel) return false;
  const repetido = !ponto || (area !== null && distancia(area, ponto) <= folga);
  let fim = reversivel ? -Infinity : inicio + PROTECAO;
  if (repetido) fim = reversivel ? Math.min(renovada + PROTECAO, inicio + LIMITE) : renovada + PROTECAO;
  if (comeco >= fim) return false;
  if (repetido) protecao.renovada = performance.now();
  return true;
}

const distancia = (area: DOMRect, { x, y }: Vetor): number => Math.hypot(
  Math.max(area.left - x, x - area.right, 0),
  Math.max(area.top - y, y - area.bottom, 0),
);

/**
 * Liga um botão da HUD. O navegador só gera clique para o primeiro dedo; o
 * segundo, usado enquanto o outro segura a garagem, é tratado aqui. `liga` é o
 * botão que fica no lugar e desfaz o que fez: repetido, também é ignorado.
 */
export function aoAcionar(botao: HTMLElement, acao: () => void, liga = false): void {
  const acionar = (e: MouseEvent): void => {
    // Pelo teclado, `detail` é zero e não há ponteiro nem lugar na tela.
    const comPonteiro = e.type === 'pointerup' || e.detail > 0;
    const comeco = comPonteiro ? comecos.get((e as PointerEvent).pointerId) : undefined;
    const ponto = comPonteiro ? { x: e.clientX, y: e.clientY } : undefined;
    if (deveIgnorar(comeco?.instante ?? e.timeStamp, ponto, liga)) return;
    if (comPonteiro) protecao = proteger(false, new DOMRect(e.clientX, e.clientY), FOLGA, e.timeStamp);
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
    if (e.button === 0 && !deveIgnorar(e.timeStamp, { x: e.clientX, y: e.clientY }, true)) acao();
  });
  tecla.addEventListener('mousedown', (e) => e.preventDefault());
  tecla.addEventListener('click', (e) => {
    if (e.detail === 0 && !deveIgnorar(e.timeStamp)) acao(); // pelo teclado ou pelo leitor de tela
  });
}
