import type { Tela } from '../regras/camera';
import { encaixarHud, type Lado, type Reserva } from '../regras/espaco-tela';
import type { Retangulo, Vetor } from '../regras/geometria';
import { ALERTA, aoAcionar, focar } from './pecas';
import './hud-contextual.css';

const FIXOS = '.dinheiro, .semana, .abrir-menu, .construir, .camera, .canto, .expediente, .joystick, .volta';
const TELA_BAIXA = '(orientation: landscape) and (max-height: 500px)';

/** Área livre usada quando a HUD não cabe em nenhum lado do alvo. Em tela baixa, quem abre informa. */
const RESERVA: Reserva = { esquerda: 12, topo: 66, direita: 12, base: 218 };

export interface BotaoContextual {
  texto: string;
  icone: string;
  titulo?: string;
  primario?: boolean;
  /** Ainda não funciona: aparece apagado, com este motivo embaixo, e acionar não faz nada. */
  bloqueio?: string;
  acao?: () => void;
}

export interface ConteudoContextual {
  /** Nome do alvo, para leitor de tela. */
  nome: string;
  aviso?: string;
  botoes: readonly BotaoContextual[];
  /** Um embaixo do outro, para três ou mais caberem em telas estreitas. */
  emColuna?: boolean;
  /** Botão direito sobre a HUD, que vale o mesmo que sobre a garagem. */
  aoCancelar: () => void;
  /**
   * Recebe cada clique ou toque antes dos botões, em pixels CSS, e diz se ficou
   * com ele. Serve para o segundo toque de um duplo que começou na garagem.
   */
  desviar?: (ponto: Vetor, instante: number) => boolean;
}

/** Botões ao lado do que o jogador escolheu na garagem. Só há uma, com os botões de cada alvo. */
export class HudContextual {
  private readonly elemento = document.createElement('div');
  private readonly telaBaixa = window.matchMedia(TELA_BAIXA);
  private lado: Lado | null = null;
  private aoCancelar: () => void = () => {};
  private desviar: ConteudoContextual['desviar'];

  constructor(private readonly raiz: HTMLElement) {
    this.elemento.className = 'painel contextual';
    this.elemento.setAttribute('role', 'group');
    this.elemento.hidden = true;
    raiz.append(this.elemento);
    this.elemento.addEventListener('mousedown', (e) => {
      if (e.button !== 2) return;
      e.preventDefault(); // o clique não disputa o foco com o de quem cancela
      this.aoCancelar();
    });
    this.elemento.addEventListener('click', (e) => {
      if (e.detail === 0) return; // pelo teclado, é sempre do botão
      if (this.desviar?.({ x: e.clientX, y: e.clientY }, e.timeStamp)) e.stopPropagation();
    }, { capture: true });
  }

  abrir({ nome, aviso, botoes, emColuna = false, aoCancelar, desviar }: ConteudoContextual): void {
    this.aoCancelar = aoCancelar;
    this.desviar = desviar;
    this.elemento.setAttribute('aria-label', nome);
    this.elemento.classList.toggle('coluna', emColuna);
    this.elemento.replaceChildren(...botoes.map((b) => {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = b.primario ? 'botao primario' : 'botao';
      botao.innerHTML = b.icone + b.texto;
      if (b.titulo) botao.title = b.titulo;
      if (b.bloqueio) {
        // Continua no Tab, para quem usa o teclado também saber que existe.
        botao.setAttribute('aria-disabled', 'true');
        botao.innerHTML = `${b.icone}<span>${b.texto}<span class="oculto">.</span><small>${b.bloqueio}</small></span>`;
      }
      aoAcionar(botao, () => b.acao?.());
      return botao;
    }));
    if (aviso) {
      const p = document.createElement('p');
      p.innerHTML = `${ALERTA}<span>${aviso}</span>`;
      this.elemento.prepend(p);
    }
    this.elemento.hidden = false;
    this.lado = null;
  }

  fechar(): void {
    this.elemento.hidden = true;
    this.lado = null;
  }

  focar(): void {
    focar(this.elemento.querySelector('button'));
  }

  get aberta(): boolean {
    return !this.elemento.hidden;
  }

  get comFoco(): boolean {
    return this.elemento.contains(document.activeElement);
  }

  /** Chamar a cada quadro enquanto aberta, com as áreas do alvo e do personagem na tela em pixels CSS. */
  posicionar(alvo: Retangulo, personagem: Retangulo, tela: Tela, reservaBaixa: Reserva): void {
    const hud = { largura: this.elemento.offsetWidth, altura: this.elemento.offsetHeight };
    const reserva = this.telaBaixa.matches ? reservaBaixa : RESERVA;
    const encaixar = (fixos: Retangulo[]) => encaixarHud(alvo, hud, tela, fixos, this.lado, reserva, personagem);
    let encaixe = encaixar(this.ocupados());
    // Sem outro lugar, ela fica por cima do cartão de aviso, que logo some.
    if (encaixe?.lado === null) encaixe = encaixar(this.ocupados(FIXOS));
    this.elemento.classList.toggle('longe', !encaixe);
    if (!encaixe) return;
    this.lado = encaixe.lado;
    this.elemento.style.translate = `${Math.round(encaixe.x)}px ${Math.round(encaixe.y)}px`;
  }

  /** Áreas da tela cobertas pela interface fixa. */
  ocupados(seletor = `${FIXOS}, .cartao`): Retangulo[] {
    return [...this.raiz.querySelectorAll(seletor)]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => ({ x: r.x, y: r.y, largura: r.width, altura: r.height }));
  }
}
