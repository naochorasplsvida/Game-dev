import type { Objeto, Rotacao, Validade } from '../regras/construcao';
import type { EstadoConstrucao } from '../regras/modo-construcao';
import type { Anuncio } from './anuncio';
import type { BotoesMoveis } from './botoes-moveis';
import type { HudContextual } from './hud-contextual';
import { ALERTA, FECHAR, aoAcionar, focar, icone, nomeDe } from './pecas';
import './hud-construcao.css';

const ICONES = {
  martelo: icone('<path d="M13.5 9.5 5 18a2.1 2.1 0 0 0 3 3l8.5-8.5"/><path d="M9 6.5 12.5 3h3L21 8.5 17 12.5z"/>'),
  mover: icone('<path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>'),
  girar: icone('<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4L20 9.2"/><path d="M20 4v5.2h-5.2"/>'),
  certo: icone('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
};

const BOTAO = `
  <button class="painel botao construir" type="button">
    ${ICONES.martelo}${FECHAR}<span aria-hidden="true">Sair</span>
  </button>`;

const MODELO = `
  <section class="painel canto" tabindex="-1" hidden>
    <div class="instrucao"><h2></h2><p></p></div>
    <p class="situacao" id="situacao">${ICONES.certo}${ALERTA}<span></span></p>
    <div class="acoes">
      <button class="botao" type="button" data-acao="girar" title="Girar (R)">${ICONES.girar}Girar</button>
      <button class="botao" type="button" data-acao="cancelar" title="Cancelar (Esc)">${FECHAR}Cancelar</button>
      <button class="botao primario" type="button" data-acao="confirmar" title="Confirmar (Enter)"
        aria-describedby="situacao">${ICONES.certo}Confirmar</button>
    </div>
  </section>`;

const SITUACAO: Record<Validade, string> = {
  valido: 'Pode ficar aqui',
  fora: 'Fora da garagem',
  ocupado: 'Ocupado por outro móvel',
  'sem-acesso': 'Sem acesso ao computador',
  'bloqueia-outro': 'Bloqueia outro computador',
  'bloqueia-passagem': 'Bloqueia a passagem',
};

const FRENTE: Record<Rotacao, string> = {
  sul: 'baixo', oeste: 'a esquerda', norte: 'cima', leste: 'a direita',
};

const DURACAO_AVISO = 2000;
const ESPERA_MOVENDO = 300;

export interface AcoesConstrucao {
  alternar(): void;
  mover(): void;
  voltar(): void;
  girar(): void;
  confirmar(): void;
}

/** Botão Construir, painel de canto e HUD ao lado do móvel. Só mostra o estado e repassa ações. */
export class HudConstrucao {
  private acoes: AcoesConstrucao | null = null;
  private readonly botao: HTMLButtonElement;
  private readonly canto: HTMLElement;
  private estado: EstadoConstrucao = { tipo: 'normal' };
  private esperaAviso = 0;

  constructor(
    private readonly raiz: HTMLElement,
    private readonly contextual: HudContextual,
    private readonly moveis: BotoesMoveis,
    private readonly anuncio: Anuncio,
  ) {
    this.achar('.camera').insertAdjacentHTML('beforebegin', BOTAO);
    raiz.insertAdjacentHTML('beforeend', MODELO);
    this.botao = this.achar('.construir');
    this.canto = this.achar('.canto');

    aoAcionar(this.botao, () => this.acoes?.alternar());
    aoAcionar(this.achar('[data-acao=girar]'), () => this.acoes?.girar());
    aoAcionar(this.achar('[data-acao=cancelar]'), () => this.acoes?.voltar());
    aoAcionar(this.achar('[data-acao=confirmar]'), () => this.acoes?.confirmar());
    // Depois de um clique de mouse ou toque, Enter volta a confirmar o movimento em vez de
    // repetir o botão. O clique feito pelo teclado tem `detail` zero e deixa o foco onde está.
    raiz.addEventListener('click', (e) => {
      if (e.detail > 0 && this.estado.tipo === 'movendo') focar(this.canto);
    });
  }

  ligar(acoes: AcoesConstrucao): void {
    this.acoes = acoes;
  }

  mostrar(estado: EstadoConstrucao, antes: EstadoConstrucao, objetos: readonly Objeto[]): void {
    this.estado = estado;
    window.clearTimeout(this.esperaAviso);
    const ativo = estado.tipo !== 'normal';
    const movendo = estado.tipo === 'movendo';
    this.raiz.classList.toggle('construindo', ativo);
    this.botao.setAttribute('aria-label', ativo ? 'Sair da construção' : 'Construir');
    this.botao.title = ativo ? 'Sair da construção (B)' : 'Construir (B)';
    this.canto.hidden = !ativo;
    this.canto.classList.toggle('movendo', movendo);
    this.moveis.listar(objetos, movendo);
    if (estado.tipo !== 'selecionado') this.contextual.fechar();

    if (estado.tipo === 'construcao') {
      this.instruir('Construção', objetos.length > 0
        ? instrucao('Clique em um móvel para mudá-lo de lugar.', 'Toque em um móvel para mudá-lo de lugar.')
        : 'Nenhum móvel na garagem ainda.');
    } else if (estado.tipo === 'selecionado') {
      this.instruir(nomeDe(estado.objeto),
        instrucao('Clique em Mover para mudar de lugar.', 'Toque em Mover para mudar de lugar.'));
      this.contextual.abrir({
        nome: 'Móvel selecionado',
        aoCancelar: () => this.acoes?.voltar(),
        botoes: [
          { texto: 'Mover', icone: ICONES.mover, primario: true, acao: () => this.acoes?.mover() },
          { texto: 'Fechar', icone: FECHAR, acao: () => this.acoes?.voltar() },
        ],
      });
    }
    if (movendo) {
      this.canto.setAttribute('role', 'application');
      this.canto.setAttribute('aria-label', 'Posicionar móvel');
      this.mostrarSituacao(estado.validade);
    } else {
      this.canto.removeAttribute('role');
      this.canto.removeAttribute('aria-label');
    }
    this.reagir(antes, objetos);
  }

  /** O jogador tentou confirmar em um lugar inválido. */
  recusar(validade: Validade): void {
    const situacao = this.achar('.situacao');
    situacao.classList.remove('recusado');
    void situacao.offsetWidth; // reinicia o destaque se ele ainda estiver aceso
    situacao.classList.add('recusado');
    this.anuncio.dizer(`${SITUACAO[validade]}.`);
  }

  /** Foco e avisos de cada mudança de estado. */
  private reagir(antes: EstadoConstrucao, objetos: readonly Objeto[]): void {
    const { estado } = this;
    const compra = antes.tipo === 'movendo' && !antes.objeto ? antes.previa : null;
    const colocou = compra !== null && objetos.some((o) => o.id === compra.id);
    if (estado.tipo === 'normal') {
      if (antes.tipo === 'normal') return;
      focar(this.botao);
      if (compra) this.anuncio.dizer(colocou ? 'Móvel posicionado.' : 'Compra desfeita.');
      else this.anuncio.dizer(`${antes.tipo === 'movendo' ? 'Movimento cancelado. ' : ''}Construção desligada.`);
    } else if (estado.tipo === 'construcao') {
      if (antes.tipo === 'normal') {
        focar(this.botao);
        const n = objetos.length;
        this.anuncio.dizer(`Construção ligada. ${n} ${n === 1 ? 'móvel' : 'móveis'} na garagem.`);
      } else if (antes.tipo !== 'construcao') {
        focar(this.moveis.botao(antes.tipo === 'movendo' ? antes.previa.id : antes.objeto.id));
        if (compra && !colocou) this.anuncio.dizer('Compra desfeita.');
        else if (antes.tipo === 'movendo') this.avisarConfirmacao(objetos);
      }
    } else if (estado.tipo === 'selecionado') {
      this.contextual.focar();
      this.anuncio.dizer(antes.tipo === 'movendo'
        ? 'Movimento cancelado. O móvel voltou ao lugar.'
        : `${nomeDe(estado.objeto)} selecionado.`);
    } else if (antes.tipo !== 'movendo') {
      focar(this.canto);
      this.anuncio.dizer(`Movendo ${nomeDe(estado.previa)}.`);
    } else {
      const { coluna, linha, rotacao } = estado.previa;
      const mudanca = rotacao === antes.previa.rotacao
        ? `Coluna ${coluna + 1}, linha ${linha + 1}`
        : `Frente para ${FRENTE[rotacao]}`;
      this.anuncio.dizer(`${mudanca}. ${SITUACAO[estado.validade]}.`, ESPERA_MOVENDO);
    }
  }

  private avisarConfirmacao(objetos: readonly Objeto[]): void {
    this.instruir('Construção', 'Móvel posicionado.');
    this.anuncio.dizer('Móvel posicionado.');
    const { estado } = this;
    this.esperaAviso = window.setTimeout(() => {
      if (this.estado === estado) this.mostrar(estado, estado, objetos);
    }, DURACAO_AVISO);
  }

  private instruir(titulo: string, html: string): void {
    this.achar('.instrucao h2').textContent = titulo;
    this.achar('.instrucao p').innerHTML = html;
  }

  private mostrarSituacao(validade: Validade): void {
    const situacao = this.achar('.situacao');
    situacao.classList.toggle('invalida', validade !== 'valido');
    situacao.classList.remove('recusado');
    this.achar('.situacao span').textContent = SITUACAO[validade];
    this.achar('[data-acao=confirmar]').setAttribute('aria-disabled', String(validade !== 'valido'));
  }

  private achar<T extends HTMLElement = HTMLButtonElement>(seletor: string): T {
    return this.raiz.querySelector<T>(seletor)!;
  }
}

const instrucao = (teclado: string, toque: string): string =>
  `<span class="so-teclado">${teclado}</span><span class="so-toque">${toque}</span>`;
