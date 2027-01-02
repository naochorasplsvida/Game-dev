import { SEMANA_FALENCIA, type FalhaDoAutomatico } from '../regras/divida';
import { FilaAvisos, daDivida, type Recado } from '../regras/fila-avisos';
import { PRODUTOS } from '../regras/loja';
import { faltaAoAutomatico } from '../regras/modo-divida';
import { EMPRESTIMO, formatarDinheiro, restante, type Partida } from '../regras/partida';
import { semanaAtual } from '../regras/relogio';
import type { Anuncio } from './anuncio';
import { ALERTA, FECHAR, INFORMACAO, aoAcionar, icone } from './pecas';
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

type Cartao = Exclude<Recado, { tipo: 'nova-semana' | 'ultima-semana' }>;

/** Por que o pagamento automático não evitou a multa. */
const motivoDaFalha = (falha: NonNullable<FalhaDoAutomatico>): string => (falha.motivo === 'saldo'
  ? `Faltaram ${formatarDinheiro(falha.faltou)} para o pagamento automático.`
  : `O automático não pagou, para guardar ${formatarDinheiro(PRODUTOS['kit-basico'].preco)} do computador.`);

/** O que cada cartão diz. O título é opcional. */
function textos(recado: Cartao): { titulo?: string; texto: string } {
  switch (recado.tipo) {
    case 'emprestimo':
      return {
        texto: `Você conseguiu o único empréstimo que lhe foi oferecido: ${formatarDinheiro(EMPRESTIMO)}. `
          + 'Agora você tem 3 meses para pagar essa dívida.',
      };
    case 'automatico-ligado':
      if (recado.falta > 0) {
        return {
          titulo: 'Pagamento automático sem saldo',
          texto: `Faltam ${formatarDinheiro(recado.falta)} para o jogo quitar a dívida no fim da semana ${recado.semana}.`,
        };
      }
      return {
        titulo: 'Pagamento automático ligado',
        texto: `No fim da semana ${recado.semana}, o jogo vai pagar ${formatarDinheiro(recado.centavos)} `
          + 'e quitar a dívida.',
      };
    case 'multa':
      return {
        titulo: `Multa de ${formatarDinheiro(recado.multa)}`,
        texto: recado.falha
          ? `${motivoDaFalha(recado.falha)} Pague ${formatarDinheiro(recado.restante)} até o fim da semana ${SEMANA_FALENCIA}.`
          : `O prazo venceu. Agora faltam ${formatarDinheiro(recado.restante)}, `
            + `e você tem até o fim da semana ${SEMANA_FALENCIA} para pagar.`,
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
  /** O que `faltaAoAutomatico` dizia da última vez. */
  private falta: number | null = null;

  constructor(
    raiz: HTMLElement,
    private readonly anuncio: Anuncio,
    verDivida: () => void,
    /** Chegou a vez da última semana do prazo, e a garagem está livre para a janela. */
    private readonly vencer: () => void,
  ) {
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

  /** O pagamento automático, com o saldo de agora. */
  receberAutomatico(partida: Partida): void {
    this.falta = faltaAoAutomatico(partida);
    this.fila.receber({
      tipo: 'automatico-ligado',
      semana: semanaAtual(partida),
      centavos: restante(partida.divida),
      falta: this.falta ?? 0,
    });
  }

  /** O jogador foi ver a dívida, e os avisos dela não têm mais o que dizer. */
  descartarDivida(): void {
    this.fila.descartar(daDivida);
    this.mostrar(false);
  }

  esvaziar(): void {
    this.fila.esvaziar();
    this.falta = null;
    this.mostrar(false);
  }

  /** Chamar a cada quadro. Se `livre` for falso, o da vez se esconde e guarda o tempo que resta. */
  atualizar(partida: Partida, ms: number, livre: boolean): void {
    if (livre) {
      this.conferirAutomatico(partida);
      this.fila.avancar(ms, this.segurado());
    }
    if (this.fila.atual?.tipo === 'ultima-semana') {
      this.encerrar();
      this.vencer();
    } else this.mostrar(livre);
  }

  /** O cartão acompanha o saldo, e aparece se uma compra acabou de impedir o pagamento. */
  private conferirAutomatico(partida: Partida): void {
    const antes = this.falta;
    this.falta = faltaAoAutomatico(partida);
    // A janela do vencimento, se ainda vai abrir, já decide pelo saldo.
    if (this.falta === null || this.falta === antes || this.fila.tem('ultima-semana')) return;
    const impediu = antes === 0 && this.falta > 0;
    if (impediu || this.fila.tem('automatico-ligado')) this.receberAutomatico(partida);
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
    if (recado.tipo === 'ultima-semana') return;
    if (recado.tipo === 'nova-semana') {
      this.central.textContent = `Semana ${recado.semana}`;
      this.anuncio.dizer(`Semana ${recado.semana}.`);
      return;
    }
    const { titulo, texto } = textos(recado);
    const alerta = recado.tipo === 'multa' || (recado.tipo === 'automatico-ligado' && recado.falta > 0);
    this.achar('.simbolo').innerHTML = alerta ? ALERTA : recado.tipo === 'emprestimo' ? DINHEIRO : INFORMACAO;
    this.cartao.classList.toggle('alerta', alerta);
    this.achar('h2').hidden = !titulo;
    this.achar('h2').textContent = titulo ?? '';
    this.achar('p').textContent = texto;
    this.achar('[data-acao=ver-divida]').hidden = !daDivida(recado);
    this.anuncio.dizer(titulo ? `${titulo}. ${texto}` : texto);
  }

  /** Quem está lendo, com o mouse sobre o cartão ou o foco nele, não o perde enquanto não houver outro. */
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
