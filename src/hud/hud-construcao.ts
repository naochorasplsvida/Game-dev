import type { Tela } from '../regras/camera';
import { CATALOGO, type Objeto, type Rotacao, type Validade } from '../regras/construcao';
import { encaixarHud, type Lado, type Reserva } from '../regras/espaco-tela';
import type { Retangulo } from '../regras/geometria';
import type { EstadoConstrucao } from '../regras/modo-construcao';
import { icone } from './icone';
import './hud-construcao.css';

const ICONES = {
  martelo: icone('<path d="M13.5 9.5 5 18a2.1 2.1 0 0 0 3 3l8.5-8.5"/><path d="M9 6.5 12.5 3h3L21 8.5 17 12.5z"/>'),
  fechar: icone('<path d="M6 6l12 12M18 6 6 18"/>'),
  mover: icone('<path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>'),
  girar: icone('<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4L20 9.2"/><path d="M20 4v5.2h-5.2"/>'),
  certo: icone('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  alerta: icone('<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>'),
};

const BOTAO = `
  <button class="painel botao construir" type="button">
    ${ICONES.martelo}${ICONES.fechar}<span aria-hidden="true">Sair</span>
  </button>`;

const MODELO = `
  <div class="moveis"></div>
  <div class="painel contextual" role="group" aria-label="Móvel selecionado" hidden>
    <button class="botao primario" type="button" data-acao="mover">${ICONES.mover}Mover</button>
    <button class="botao" type="button" data-acao="fechar">${ICONES.fechar}Fechar</button>
  </div>
  <section class="painel canto" tabindex="-1" hidden>
    <div class="instrucao"><h2></h2><p></p></div>
    <p class="situacao" id="situacao">${ICONES.certo}${ICONES.alerta}<span></span></p>
    <div class="acoes">
      <button class="botao" type="button" data-acao="girar" title="Girar (R)">${ICONES.girar}Girar</button>
      <button class="botao" type="button" data-acao="cancelar" title="Cancelar (Esc)">${ICONES.fechar}Cancelar</button>
      <button class="botao primario" type="button" data-acao="confirmar" title="Confirmar (Enter)"
        aria-describedby="situacao">${ICONES.certo}Confirmar</button>
    </div>
  </section>
  <div class="oculto anuncio" aria-live="polite"></div>`;

const SITUACAO: Record<Validade, string> = {
  valido: 'Pode ficar aqui',
  fora: 'Fora da garagem',
  ocupado: 'Ocupado por outro móvel',
  'sem-acesso': 'Sem acesso ao computador',
};

const FRENTE: Record<Rotacao, string> = {
  sul: 'baixo', oeste: 'a esquerda', norte: 'cima', leste: 'a direita',
};

const TELA_BAIXA = '(orientation: landscape) and (max-height: 500px)';
/** Área livre usada quando a HUD contextual não cabe em nenhum lado do móvel. */
const RESERVA: Reserva = { esquerda: 12, topo: 66, direita: 12, base: 218 };
const RESERVA_BAIXA: Reserva = { esquerda: 146, topo: 66, direita: 104, base: 12 };

const DURACAO_AVISO = 2000;
const ESPERA_MOVENDO = 300;

export interface AcoesConstrucao {
  alternar(): void;
  selecionar(id: number): void;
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
  private readonly contextual: HTMLElement;
  private readonly moveis: HTMLElement;
  private readonly anuncio: HTMLElement;
  private readonly telaBaixa = window.matchMedia(TELA_BAIXA);
  private estado: EstadoConstrucao = { tipo: 'normal' };
  private lado: Lado | null = null;
  private esperaAviso = 0;
  private esperaAnuncio = 0;

  constructor(private readonly raiz: HTMLElement) {
    this.achar('.camera').insertAdjacentHTML('beforebegin', BOTAO);
    this.achar('.camera').insertAdjacentHTML('afterend', MODELO);
    this.botao = this.achar('.construir');
    this.canto = this.achar('.canto');
    this.contextual = this.achar('.contextual');
    this.moveis = this.achar('.moveis');
    this.anuncio = this.achar('.anuncio');

    this.aoAcionar(this.botao, () => this.acoes?.alternar());
    this.aoAcionar(this.achar('[data-acao=mover]'), () => this.acoes?.mover());
    this.aoAcionar(this.achar('[data-acao=fechar]'), () => this.acoes?.voltar());
    this.aoAcionar(this.achar('[data-acao=girar]'), () => this.acoes?.girar());
    this.aoAcionar(this.achar('[data-acao=cancelar]'), () => this.acoes?.voltar());
    this.aoAcionar(this.achar('[data-acao=confirmar]'), () => this.acoes?.confirmar());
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
    this.contextual.hidden = estado.tipo !== 'selecionado';
    if (estado.tipo !== 'selecionado') this.lado = null;
    this.listarMoveis(ativo ? objetos : [], movendo);

    if (estado.tipo === 'construcao') {
      this.instruir('Construção', objetos.length > 0
        ? instrucao('Clique em um móvel para mudá-lo de lugar.', 'Toque em um móvel para mudá-lo de lugar.')
        : 'Nenhum móvel na garagem ainda.');
    } else if (estado.tipo === 'selecionado') {
      this.instruir(nomeDe(estado.objeto),
        instrucao('Clique em Mover para mudar de lugar.', 'Toque em Mover para mudar de lugar.'));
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
    this.anunciar(`${SITUACAO[validade]}.`);
  }

  /** Chamar a cada quadro na construção, com as áreas dos móveis na tela em pixels CSS. */
  posicionar(moveis: readonly { id: number; area: Retangulo }[], tela: Tela): void {
    for (const { id, area } of moveis) {
      const botao = this.botaoDoMovel(id);
      if (!botao) continue;
      botao.style.translate = `${Math.round(area.x)}px ${Math.round(area.y)}px`;
      botao.style.width = `${Math.round(area.largura)}px`;
      botao.style.height = `${Math.round(area.altura)}px`;
    }
    if (this.estado.tipo !== 'selecionado') return;
    const { id } = this.estado.objeto;
    const movel = moveis.find((m) => m.id === id)!.area;
    const hud = { largura: this.contextual.offsetWidth, altura: this.contextual.offsetHeight };
    const encaixe = encaixarHud(
      movel, hud, tela, this.ocupados(), this.lado, this.telaBaixa.matches ? RESERVA_BAIXA : RESERVA,
    );
    this.contextual.classList.toggle('longe', !encaixe);
    if (!encaixe) return;
    this.lado = encaixe.lado;
    this.contextual.style.translate = `${Math.round(encaixe.x)}px ${Math.round(encaixe.y)}px`;
  }

  /** Áreas da tela cobertas pela interface fixa. */
  ocupados(): Retangulo[] {
    return [...this.raiz.querySelectorAll('.dinheiro, .ajuda, .construir, .camera, .canto')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => ({ x: r.x, y: r.y, largura: r.width, altura: r.height }));
  }

  /** Foco e avisos de cada mudança de estado. */
  private reagir(antes: EstadoConstrucao, objetos: readonly Objeto[]): void {
    const { estado } = this;
    if (estado.tipo === 'normal') {
      if (antes.tipo === 'normal') return;
      this.focar(this.botao);
      const desfez = antes.tipo === 'movendo' ? 'Movimento cancelado. ' : '';
      this.anunciar(`${desfez}Construção desligada.`);
    } else if (estado.tipo === 'construcao') {
      if (antes.tipo === 'normal') {
        this.focar(this.botao);
        const n = objetos.length;
        this.anunciar(`Construção ligada. ${n} ${n === 1 ? 'móvel' : 'móveis'} na garagem.`);
      } else if (antes.tipo !== 'construcao') {
        this.focar(this.botaoDoMovel(antes.objeto.id));
        if (antes.tipo === 'movendo') this.avisarConfirmacao(objetos);
      }
    } else if (estado.tipo === 'selecionado') {
      this.focar(this.achar('[data-acao=mover]'));
      this.anunciar(antes.tipo === 'movendo'
        ? 'Movimento cancelado. O móvel voltou ao lugar.'
        : `${nomeDe(estado.objeto)} selecionado.`);
    } else if (antes.tipo !== 'movendo') {
      this.focar(this.canto);
      this.anunciar(`Movendo ${nomeDe(estado.objeto)}.`);
    } else {
      const { coluna, linha, rotacao } = estado.previa;
      const mudanca = rotacao === antes.previa.rotacao
        ? `Coluna ${coluna + 1}, linha ${linha + 1}`
        : `Frente para ${FRENTE[rotacao]}`;
      this.anunciar(`${mudanca}. ${SITUACAO[estado.validade]}.`, ESPERA_MOVENDO);
    }
  }

  private avisarConfirmacao(objetos: readonly Objeto[]): void {
    this.instruir('Construção', 'Móvel posicionado.');
    this.anunciar('Móvel posicionado.');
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

  /** Um botão invisível sobre cada móvel, para escolher com Tab e Enter. */
  private listarMoveis(objetos: readonly Objeto[], desativar: boolean): void {
    for (const botao of [...this.moveis.children]) {
      if (!objetos.some((o) => String(o.id) === (botao as HTMLElement).dataset.id)) botao.remove();
    }
    for (const o of objetos) {
      let botao = this.botaoDoMovel(o.id);
      if (!botao) {
        botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'movel';
        botao.dataset.id = String(o.id);
        botao.setAttribute('aria-label', nomeDe(o));
        botao.addEventListener('click', () => this.acoes?.selecionar(o.id));
        this.moveis.append(botao);
      }
      botao.disabled = desativar;
    }
  }

  private botaoDoMovel(id: number): HTMLButtonElement | null {
    return this.moveis.querySelector(`[data-id="${id}"]`);
  }

  private focar(alvo: HTMLElement | null): void {
    alvo?.focus({ preventScroll: true });
  }

  /** Limpa antes de escrever, para o leitor de tela repetir um texto igual. */
  private anunciar(texto: string, espera = 50): void {
    window.clearTimeout(this.esperaAnuncio);
    this.anuncio.textContent = '';
    this.esperaAnuncio = window.setTimeout(() => {
      this.anuncio.textContent = texto;
    }, espera);
  }

  /** O navegador só gera clique para o primeiro dedo; o segundo é tratado aqui. */
  private aoAcionar(botao: HTMLElement, acao: () => void): void {
    botao.addEventListener('click', acao);
    botao.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch' || e.isPrimary) return;
      const r = botao.getBoundingClientRect();
      const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (dentro) acao();
    });
  }

  private achar<T extends HTMLElement = HTMLButtonElement>(seletor: string): T {
    return this.raiz.querySelector<T>(seletor)!;
  }
}

const nomeDe = (o: Objeto): string => CATALOGO[o.tipo].nome;

const instrucao = (teclado: string, toque: string): string =>
  `<span class="so-teclado">${teclado}</span><span class="so-toque">${toque}</span>`;
