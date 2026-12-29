import type { Tela } from '../regras/camera';
import { encaixarHud, type Lado, type Reserva } from '../regras/espaco-tela';
import type { Retangulo } from '../regras/geometria';
import { aoAcionar } from './botao';
import { focar } from './foco';
import { icone } from './icone';
import './hud-contextual.css';

const ALERTA = icone('<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>');
const TELA_BAIXA = '(orientation: landscape) and (max-height: 500px)';

/** Área livre usada quando a HUD não cabe em nenhum lado do alvo. Em tela baixa, quem abre informa. */
const RESERVA: Reserva = { esquerda: 12, topo: 66, direita: 12, base: 218 };

export interface BotaoContextual {
  texto: string;
  icone: string;
  titulo?: string;
  primario?: boolean;
  acao: () => void;
}

export interface ConteudoContextual {
  /** Nome do alvo, para leitor de tela. */
  nome: string;
  aviso?: string;
  botoes: readonly BotaoContextual[];
}

/** Botões ao lado do que o jogador escolheu na garagem. Só há uma, com os botões de cada alvo. */
export class HudContextual {
  private readonly elemento = document.createElement('div');
  private readonly telaBaixa = window.matchMedia(TELA_BAIXA);
  private lado: Lado | null = null;

  constructor(private readonly raiz: HTMLElement) {
    this.elemento.className = 'painel contextual';
    this.elemento.setAttribute('role', 'group');
    this.elemento.hidden = true;
    raiz.append(this.elemento);
  }

  abrir({ nome, aviso, botoes }: ConteudoContextual): void {
    this.elemento.setAttribute('aria-label', nome);
    this.elemento.replaceChildren(...botoes.map((b) => {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = b.primario ? 'botao primario' : 'botao';
      botao.innerHTML = b.icone + b.texto;
      if (b.titulo) botao.title = b.titulo;
      aoAcionar(botao, b.acao);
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

  get comFoco(): boolean {
    return this.elemento.contains(document.activeElement);
  }

  /** Chamar a cada quadro enquanto aberta, com a área do alvo na tela em pixels CSS. */
  posicionar(alvo: Retangulo, tela: Tela, reservaBaixa: Reserva): void {
    const hud = { largura: this.elemento.offsetWidth, altura: this.elemento.offsetHeight };
    const reserva = this.telaBaixa.matches ? reservaBaixa : RESERVA;
    const encaixe = encaixarHud(alvo, hud, tela, this.ocupados(), this.lado, reserva);
    this.elemento.classList.toggle('longe', !encaixe);
    if (!encaixe) return;
    this.lado = encaixe.lado;
    this.elemento.style.translate = `${Math.round(encaixe.x)}px ${Math.round(encaixe.y)}px`;
  }

  /** Áreas da tela cobertas pela interface fixa. */
  ocupados(): Retangulo[] {
    return [...this.raiz.querySelectorAll('.dinheiro, .ajuda, .construir, .camera, .canto, .joystick')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => ({ x: r.x, y: r.y, largura: r.width, altura: r.height }));
  }
}
