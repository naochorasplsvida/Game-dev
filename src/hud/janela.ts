import { aoAcionar, deveIgnorar, focar, protegido } from './pecas';
import './janela.css';

/**
 * Janela grande: cobre a garagem com um fundo escuro e recebe todos os toques.
 * Com ela aberta, só ela e os avisos do leitor de tela existem. As teclas param
 * em `Janelas`, da garagem.
 */
export class Janela {
  private readonly tela = document.createElement('div');

  /** `aoVoltar` é o toque fora do painel e o botão direito. */
  constructor(private readonly raiz: HTMLElement, modelo: string, aoVoltar: () => void) {
    this.tela.className = 'janela';
    this.tela.hidden = true;
    this.tela.innerHTML = `<div class="fundo"></div>${modelo}`;
    raiz.append(this.tela);
    aoAcionar(this.achar('.fundo'), aoVoltar);
    this.tela.addEventListener('mousedown', (e) => {
      // Um clique ignorado ou fora dos botões não tira o foco do campo ou do botão da vez.
      if (protegido() || !(e.target as Element).closest('button, input, [tabindex]')) e.preventDefault();
      if (e.button === 2 && !deveIgnorar(e.timeStamp)) aoVoltar();
    });
    this.tela.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault(); // a pinça do touchpad ampliaria a página
    }, { passive: false });
    const medida = new ResizeObserver(() => this.medirRolagem());
    for (const area of this.areasQueRolam()) {
      area.addEventListener('scroll', () => this.medirRolagem(), { passive: true });
      medida.observe(area);
      for (const parte of area.children) medida.observe(parte);
    }
  }

  get aberta(): boolean {
    return !this.tela.hidden;
  }

  /** Ao fechar, o foco volta ao botão Menu, se foi por ele que a janela abriu. */
  alternar(aberta: boolean, peloMenu = true): void {
    if (aberta === this.aberta) return;
    this.tela.hidden = !aberta;
    for (const parte of this.raiz.children) {
      if (parte !== this.tela && !parte.classList.contains('anuncio')) parte.toggleAttribute('inert', aberta);
    }
    if (!aberta && peloMenu) focar(this.raiz.querySelector('.abrir-menu'));
  }

  achar<T extends HTMLElement = HTMLElement>(seletor: string): T {
    return this.tela.querySelector<T>(seletor)!;
  }

  escrever(seletor: string, texto: string): void {
    this.achar(seletor).textContent = texto;
  }

  rolarAoTopo(): void {
    for (const area of this.areasQueRolam()) area.scrollTop = 0;
    this.medirRolagem();
  }

  /** Mostra que há mais conteúdo abaixo e deixa rolar pelo teclado. */
  medirRolagem(): void {
    for (const area of this.areasQueRolam()) {
      const sobra = area.scrollHeight - area.clientHeight;
      area.classList.toggle('tem-mais', sobra - area.scrollTop > 1);
      if (sobra > 1) area.tabIndex = 0;
      else area.removeAttribute('tabindex');
    }
  }

  /** Mantém o Tab dentro da janela. */
  prenderFoco(e: KeyboardEvent): void {
    const partes = [...this.tela.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]')]
      .filter((p) => p.getClientRects().length > 0);
    const [primeira, ultima] = [partes[0]!, partes.at(-1)!];
    const ativo = document.activeElement as HTMLElement;
    const fora = !this.tela.contains(ativo);
    // O título recebe o foco ao abrir, mas não faz parte da volta do Tab.
    const noTitulo = e.shiftKey && !partes.includes(ativo);
    if (fora || noTitulo || ativo === (e.shiftKey ? primeira : ultima)) {
      e.preventDefault();
      focar(e.shiftKey ? ultima : primeira);
    }
  }

  private areasQueRolam(): HTMLElement[] {
    return [...this.tela.querySelectorAll<HTMLElement>('.rola')];
  }
}

/**
 * Escreve uma linha que descreve um botão, ou a esconde. Escondida, também fica
 * vazia: por `aria-describedby`, o leitor de tela lê até o que não aparece.
 */
export function escreverLinha(linha: HTMLElement, html: string | null): void {
  linha.hidden = html === null;
  linha.innerHTML = html ?? '';
}

/** Acende de novo o destaque de uma linha que o jogador precisa ler. */
export function destacar(linha: HTMLElement): void {
  linha.classList.remove('recusado');
  void linha.offsetWidth; // reinicia o destaque se ele ainda estiver aceso
  linha.classList.add('recusado');
}
