import type { Vetor } from '../regras/geometria';

/** Teclas pela posição física, para WASD funcionar em qualquer layout. */
export const EIXOS: Record<string, readonly [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** Enquanto o foco está em um campo, as teclas são do texto, não do jogo. */
export function emCampoDeTexto(e: Event): boolean {
  const alvo = e.target;
  return (
    alvo instanceof HTMLElement &&
    (alvo.isContentEditable || alvo.matches('input, textarea, select'))
  );
}

export class Teclado {
  private readonly pressionadas = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!(e.code in EIXOS) || e.ctrlKey || e.metaKey || e.altKey || emCampoDeTexto(e)) return;
      e.preventDefault(); // as setas rolariam a página
      if (!e.repeat) this.pressionadas.add(e.code); // depois de `soltar`, só vale apertar de novo
    });
    window.addEventListener('keyup', (e) => this.pressionadas.delete(e.code));
    // Ao perder o foco o navegador não avisa que a tecla foi solta.
    window.addEventListener('blur', () => this.soltar());
    window.addEventListener('focusin', (e) => {
      if (emCampoDeTexto(e)) this.soltar();
    });
  }

  soltar(): void {
    this.pressionadas.clear();
  }

  direcao(): Vetor {
    let x = 0;
    let y = 0;
    for (const codigo of this.pressionadas) {
      x += EIXOS[codigo]![0];
      y += EIXOS[codigo]![1];
    }
    return { x: Math.sign(x), y: Math.sign(y) };
  }
}
