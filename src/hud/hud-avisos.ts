import { SEMANA_FALENCIA, SEMANA_MULTA } from '../regras/divida';
import { FilaAvisos, daDivida, type Recado } from '../regras/fila-avisos';
import { EMPRESTIMO, formatarDinheiro } from '../regras/partida';
import type { Anuncio } from './anuncio';
import { ALERTA, FECHAR, aoAcionar, icone } from './pecas';
import './hud-avisos.css';

const DINHEIRO = icone('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>');

const MODELO = `
  <p class="painel central" hidden></p>
  <section class="painel cartao" aria-label="Aviso" hidden>
    <span class="simbolo"></span>
    <div>
      <h2></h2>
      <p></p>
      <button class="botao" type="button" data-acao="ver-divida">Ver a dívida</button>
    </div>
    <button class="botao" type="button" data-acao="fechar-aviso" aria-label="Fechar aviso" title="Fechar aviso">${FECHAR}</button>
  </section>`;

/** O que cada cartão diz. O título é opcional. */
function textos(recado: Exclude<Recado, { tipo: 'nova-semana' }>): { titulo?: string; texto: string } {
  switch (recado.tipo) {
    case 'emprestimo':
      return {
        texto: `Você conseguiu o único empréstimo que lhe foi oferecido: ${formatarDinheiro(EMPRESTIMO)}. `
          + 'Agora você tem 3 meses para pagar essa dívida.',
      };
    case 'aviso-multa':
      return {
        titulo: 'Última semana do prazo',
        texto: `Se a dívida não for paga até o fim da semana ${SEMANA_MULTA}, entra uma multa de 5%, `
          + `hoje de ${formatarDinheiro(recado.multa)}.`,
      };
    case 'multa':
      return {
        titulo: `Multa de ${formatarDinheiro(recado.multa)}`,
        texto: `O prazo venceu. Agora faltam ${formatarDinheiro(recado.restante)}, `
          + `e você tem até o fim da semana ${SEMANA_FALENCIA} para pagar.`,
      };
    case 'aviso-falencia':
      return {
        titulo: 'Última semana para pagar',
        texto: `Faltam ${formatarDinheiro(recado.restante)}. Se a dívida não for paga até o fim da semana `
          + `${SEMANA_FALENCIA}, a empresa vai à falência e a partida termina.`,
      };
  }
}

/** Avisos que não param o jogo: a semana nova, no centro, e os cartões. */
export class HudAvisos {
  private readonly fila = new FilaAvisos();
  private readonly central: HTMLElement;
  private readonly cartao: HTMLElement;
  private escrito: Recado | null = null;
  private ponteiro: { x: number; y: number } | null = null;

  constructor(raiz: HTMLElement, private readonly anuncio: Anuncio, verDivida: () => void) {
    raiz.insertAdjacentHTML('beforeend', MODELO);
    this.central = raiz.querySelector('.central')!;
    this.cartao = raiz.querySelector('.cartao')!;
    aoAcionar(this.achar('[data-acao=fechar-aviso]'), () => this.encerrar());
    aoAcionar(this.achar('[data-acao=ver-divida]'), () => {
      this.encerrar();
      verDivida();
    });
    // O cartão deixa o ponteiro passar para a garagem, então não há eventos dele.
    window.addEventListener('pointermove', (e) => {
      this.ponteiro = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
    });
    document.addEventListener('pointerleave', () => (this.ponteiro = null));
  }

  receber(recado: Recado): void {
    this.fila.receber(recado);
  }

  /** O jogador foi ver a dívida, e os avisos dela não têm mais o que dizer. */
  descartarDivida(): void {
    this.fila.descartar(daDivida);
    this.mostrar(false);
  }

  esvaziar(): void {
    this.fila.esvaziar();
    this.mostrar(false);
  }

  /** Chamar a cada quadro. Se `livre` for falso, o da vez se esconde e guarda o tempo que resta. */
  atualizar(ms: number, livre: boolean): void {
    if (livre) this.fila.avancar(ms, this.segurado());
    this.mostrar(livre);
  }

  private encerrar(): void {
    this.fila.encerrar();
    this.mostrar(false);
  }

  private mostrar(livre: boolean): void {
    const { atual } = this.fila;
    const novo = atual !== this.escrito;
    if (novo) this.escrito = atual;
    if (novo && atual) this.escrever(atual);
    const noCentro = atual?.tipo === 'nova-semana';
    this.central.hidden = !livre || !noCentro;
    this.cartao.hidden = !livre || !atual || noCentro;
  }

  private escrever(recado: Recado): void {
    if (recado.tipo === 'nova-semana') {
      this.central.textContent = `Semana ${recado.semana}`;
      this.anuncio.dizer(`Semana ${recado.semana}.`);
      return;
    }
    const { titulo, texto } = textos(recado);
    this.achar('.simbolo').innerHTML = titulo ? ALERTA : DINHEIRO;
    this.achar('h2').hidden = !titulo;
    this.achar('h2').textContent = titulo ?? '';
    this.achar('p').textContent = texto;
    this.achar('[data-acao=ver-divida]').hidden = !daDivida(recado);
    this.anuncio.dizer(titulo ? `${titulo}. ${texto}` : texto);
  }

  /** Quem está lendo, com o mouse sobre o cartão ou o foco nele, não o perde. */
  private segurado(): boolean {
    if (this.cartao.hidden) return false;
    if (this.cartao.contains(document.activeElement)) return true;
    if (!this.ponteiro) return false;
    const { left, right, top, bottom } = this.cartao.getBoundingClientRect();
    const { x, y } = this.ponteiro;
    return x >= left && x <= right && y >= top && y <= bottom;
  }

  private achar(seletor: string): HTMLElement {
    return this.cartao.querySelector<HTMLElement>(seletor)!;
  }
}
