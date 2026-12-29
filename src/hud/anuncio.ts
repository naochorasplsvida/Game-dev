/** Região oculta que o leitor de tela lê quando o texto muda. */
export class Anuncio {
  private readonly elemento = document.createElement('div');
  private espera = 0;

  constructor(raiz: HTMLElement) {
    this.elemento.className = 'oculto anuncio';
    this.elemento.setAttribute('aria-live', 'polite');
    raiz.append(this.elemento);
  }

  /** Limpa antes de escrever, para o leitor de tela repetir um texto igual. */
  dizer(texto: string, espera = 50): void {
    window.clearTimeout(this.espera);
    this.elemento.textContent = '';
    this.espera = window.setTimeout(() => {
      this.elemento.textContent = texto;
    }, espera);
  }
}
