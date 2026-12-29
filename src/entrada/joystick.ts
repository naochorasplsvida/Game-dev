import type { Vetor } from '../regras/geometria';

const ZONA_MORTA = 0.2;

/** Direcional virtual para telas de toque. */
export class Joystick {
  private readonly base = document.createElement('div');
  private readonly alavanca = document.createElement('div');
  private ponteiro: number | null = null;
  private vetor: Vetor = { x: 0, y: 0 };

  constructor(pai: HTMLElement) {
    this.base.className = 'joystick';
    this.base.setAttribute('role', 'img');
    this.base.setAttribute('aria-label', 'Direcional: arraste para andar');
    this.base.append(this.alavanca);
    pai.append(this.base);

    this.base.addEventListener('pointerdown', (e) => {
      if (this.ponteiro !== null) return;
      this.ponteiro = e.pointerId;
      this.base.setPointerCapture(e.pointerId);
      this.mover(e);
    });
    this.base.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.ponteiro) this.mover(e);
    });
    for (const fim of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.base.addEventListener(fim, (e) => {
        if (e.pointerId === this.ponteiro) this.soltar();
      });
    }
    window.addEventListener('blur', () => this.soltar());
  }

  direcao(): Vetor {
    return this.vetor;
  }

  private mover(e: PointerEvent): void {
    const area = this.base.getBoundingClientRect();
    const raio = area.width / 2;
    const x = (e.clientX - area.left - raio) / raio;
    const y = (e.clientY - area.top - raio) / raio;
    const tamanho = Math.hypot(x, y);
    const fator = tamanho > 1 ? 1 / tamanho : 1;
    this.vetor = tamanho < ZONA_MORTA ? { x: 0, y: 0 } : { x: x * fator, y: y * fator };
    this.alavanca.style.translate = `${x * fator * raio * 0.6}px ${y * fator * raio * 0.6}px`;
  }

  private soltar(): void {
    this.ponteiro = null;
    this.vetor = { x: 0, y: 0 };
    this.alavanca.style.translate = '';
  }
}
