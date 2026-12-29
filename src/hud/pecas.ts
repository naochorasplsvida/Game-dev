import { CATALOGO, type Objeto } from '../regras/construcao';
import type { Vetor } from '../regras/geometria';

/** Peças usadas por mais de uma parte da HUD. */

export const icone = (desenho: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${desenho}</svg>`;

export const FECHAR = icone('<path d="M6 6l12 12M18 6 6 18"/>');
export const ALERTA = icone('<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>');

export const nomeDe = (o: Objeto): string => CATALOGO[o.tipo].nome;

export function focar(alvo: HTMLElement | null): void {
  alvo?.focus({ preventScroll: true });
}

/** Até quando, em ms, e a que distância, em pixels CSS, um toque ainda é do botão que sumiu. */
const SOBRA = { tempo: 400, distancia: 30 };
let sumido = { area: new DOMRect(), folga: 0, instante: -Infinity };

/**
 * Liga um botão da HUD. O navegador só gera clique para o primeiro dedo; o
 * segundo, usado enquanto o outro segura a garagem, é tratado aqui.
 */
export function aoAcionar(botao: HTMLElement, acao: () => void): void {
  const acionar = (e: MouseEvent): void => {
    const area = new DOMRect(e.clientX, e.clientY);
    sumido = { area, folga: SOBRA.distancia, instante: e.timeStamp };
    acao();
  };
  botao.addEventListener('click', (e) => {
    if (e.detail === 0) acao(); // pelo teclado, sem lugar na tela
    else acionar(e);
  });
  botao.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    const r = botao.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (dentro) acionar(e);
  });
}

/** Chamar antes de esconder um botão que o jogador não acionou, mas pode estar prestes a tocar. */
export function vaiSumir(botao: HTMLElement): void {
  sumido = { area: botao.getBoundingClientRect(), folga: 0, instante: performance.now() };
}

/**
 * Diz se um toque na garagem era para o botão que acabou de sumir dali: o
 * segundo de dois toques seguidos, ou um que chegou tarde. `ponto` está em
 * pixels CSS e `instante` é o `timeStamp` do evento.
 */
export function eraDoBotao({ x, y }: Vetor, instante: number): boolean {
  const { area, folga } = sumido;
  const dx = Math.max(area.left - x, x - area.right, 0);
  const dy = Math.max(area.top - y, y - area.bottom, 0);
  return instante - sumido.instante < SOBRA.tempo && Math.hypot(dx, dy) <= folga;
}
