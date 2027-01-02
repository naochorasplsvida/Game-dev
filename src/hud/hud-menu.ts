import type { Partida } from '../regras/partida';
import { prazoDaDivida } from '../regras/relogio';
import { SEMANA_MULTA } from '../regras/divida';
import { ALERTA, aoAcionar, focar, icone } from './pecas';
import './hud-menu.css';

const ICONES = {
  menu: icone('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  voltar: icone('<path d="M9 5 4 10l5 5"/><path d="M4 10h10a5.5 5.5 0 0 1 0 11h-2"/>'),
  loja: icone('<path d="M5 8h14l1 12.5H4z"/><path d="M8.5 11V7a3.5 3.5 0 0 1 7 0v4"/>'),
  divida: icone('<path d="M3 9.5 12 4l9 5.5z"/><path d="M5.5 12.5V18M10 12.5V18M14 12.5V18M18.5 12.5V18M3 21h18"/>'),
  controles: icone('<path d="M9.2 9.2a2.9 2.9 0 1 1 4.2 2.6c-.9.5-1.4 1.1-1.4 2.2"/><path d="M12 17.6v.1"/>'),
};

const item = (secao: Secao, nome: string, tecla: string): string => `
  <button class="secao" type="button" data-secao="${secao}">
    ${ICONES[secao]}<span>${nome} <small></small></span><kbd class="so-teclado" aria-hidden="true">${tecla}</kbd>
  </button>`;

const MODELO = `
  <button class="painel botao abrir-menu" type="button" aria-controls="menu">${ICONES.menu}${ICONES.voltar}<i></i></button>
  <div class="painel" id="menu" hidden>
    ${item('loja', 'Loja', 'L')}${item('divida', 'Empréstimos e dívidas', 'E')}${item('controles', 'Controles', 'H')}
  </div>`;

type Secao = 'loja' | 'divida' | 'controles';
export type AcoesMenu = Record<Secao, () => void>;

/** Menu geral: o botão no canto e a lista das seções. Não para o tempo. */
export class HudMenu {
  private readonly botao: HTMLButtonElement;
  private readonly lista: HTMLElement;
  private readonly prazo: HTMLElement;
  private situacao = '';
  /** O gesto que começou fechando o menu na garagem não vale para mais nada, até o último dedo. */
  private consumindo = false;

  constructor(
    private readonly raiz: HTMLElement,
    private readonly acoes: AcoesMenu,
    /** O menu vai abrir. */
    private readonly aoAbrir: () => void,
  ) {
    raiz.insertAdjacentHTML('beforeend', MODELO);
    this.botao = raiz.querySelector('.abrir-menu')!;
    this.lista = raiz.querySelector('#menu')!;
    this.prazo = this.lista.querySelector('[data-secao=divida] small')!;
    this.fechar();
    this.avisar(false);
    aoAcionar(this.botao, () => this.alternar(), true); // o segundo toque desfaria o primeiro
    for (const botao of this.lista.querySelectorAll<HTMLElement>('.secao')) {
      aoAcionar(botao, () => {
        this.fechar();
        this.acoes[botao.dataset.secao as Secao]();
      });
    }
    this.fecharComOutroComando();
  }

  get aberto(): boolean {
    return !this.lista.hidden;
  }

  alternar(): void {
    if (this.aberto) return this.fechar();
    if (this.raiz.classList.contains('movendo')) return;
    this.aoAbrir();
    this.mudar(true);
    focar(this.botao);
  }

  fechar(): void {
    if (this.lista.contains(document.activeElement)) focar(this.botao);
    this.mudar(false);
  }

  /** A bolinha que chama para a janela da dívida. */
  avisar(sim: boolean): void {
    this.botao.classList.toggle('com-bolinha', sim);
    this.botao.setAttribute('aria-label', sim ? 'Menu, aviso sobre a dívida' : 'Menu');
  }

  /** Chamar a cada quadro: a semana pode virar com o menu aberto. */
  atualizar(partida: Partida): void {
    const [texto, urgente] = situacaoDaDivida(partida);
    if (texto === this.situacao) return;
    this.situacao = texto;
    this.prazo.innerHTML = urgente ? `${ALERTA}${texto}` : texto;
    this.prazo.classList.toggle('urgente', urgente);
  }

  private mudar(aberto: boolean): void {
    this.lista.hidden = !aberto;
    this.botao.setAttribute('aria-expanded', String(aberto));
    this.botao.title = aberto ? 'Fechar o menu (M)' : 'Menu (M)';
  }

  /** Outro botão da HUD e o direcional fecham o menu e fazem a sua ação; na garagem, o toque só o fecha. */
  private fecharComOutroComando(): void {
    const daqui = (e: Event): boolean => this.botao.contains(e.target as Node) || this.lista.contains(e.target as Node);
    const naHud = (e: Event): void => {
      if (this.aberto && !daqui(e)) this.fechar();
    };
    this.raiz.addEventListener('pointerdown', naHud, { capture: true });
    this.raiz.addEventListener('click', naHud, { capture: true }); // pelo teclado não há ponteiro
    window.addEventListener('pointerdown', (e) => {
      const naGaragem = e.target instanceof HTMLCanvasElement;
      if (e.isPrimary) this.consumindo = this.aberto && naGaragem;
      if (!this.consumindo || !naGaragem) return;
      e.stopPropagation();
      this.fechar();
    }, { capture: true });
    // O botão direito também cancela pelo `mousedown`.
    window.addEventListener('mousedown', (e) => {
      if (this.consumindo && e.target instanceof HTMLCanvasElement) e.stopPropagation();
    }, { capture: true });
  }
}

/** A segunda linha do item, e se ela pede pressa. */
function situacaoDaDivida(partida: Partida): [string, boolean] {
  const prazo = prazoDaDivida(partida);
  if (!prazo) return ['Quitado', false];
  const { semana, faltam } = prazo;
  if (faltam > 1) return [`Vence na semana ${semana}`, false];
  return [semana === SEMANA_MULTA ? 'Vence nesta semana' : 'Última semana para pagar', true];
}
