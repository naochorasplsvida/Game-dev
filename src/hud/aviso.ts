const DURACAO = 4000;

/** Recado curto para o jogador, no lugar da dica. */
export class Aviso {
  private readonly elemento = document.createElement('p');
  private espera = 0;

  constructor(private readonly raiz: HTMLElement) {
    this.elemento.className = 'painel recado aviso';
    this.elemento.hidden = true;
    raiz.append(this.elemento);
  }

  get visivel(): boolean {
    return !this.elemento.hidden;
  }

  mostrar(texto: string): void {
    window.clearTimeout(this.espera);
    this.elemento.textContent = texto;
    this.alternar(true);
    this.espera = window.setTimeout(() => this.esconder(), DURACAO);
  }

  esconder(): void {
    window.clearTimeout(this.espera);
    this.alternar(false);
  }

  private alternar(visivel: boolean): void {
    this.elemento.hidden = !visivel;
    this.raiz.classList.toggle('com-aviso', visivel);
  }
}
