import type { Retangulo, Vetor } from '../regras/geometria';
import {
  aplicarZoom, areaNaTela, enquadrar, interpolar, limitarVista, limitesZoom, telaParaMundo,
  type LimitesZoom, type Margens, type Tela, type Vista,
} from '../regras/camera';

const DURACAO_CENTRALIZAR = 0.45;
const DURACAO_DESLIZAR = 0.18;
const FATOR_BOTAO = 1.3;
const SENSIBILIDADE_RODA = 0.0016;
/** Quanto o ponteiro anda, em pixels CSS, antes de o toque virar arraste. */
const LIMITE_MOUSE = 4;
const LIMITE_TOQUE = 8;

/** O que a câmera precisa saber. As medidas estão em pixels do canvas. */
export interface Cenario {
  /** Área enquadrada no início. */
  total: Retangulo;
  /** Área de onde o centro da tela não sai. */
  piso: Retangulo;
  tela: Tela;
  margens: Margens;
  /** Pixels do canvas por pixel CSS. */
  densidade: number;
}

/** Quem recebe um arraste no lugar da câmera. Os pontos estão em pixels do canvas. */
export interface DonoDoArraste {
  mover(ponto: Vetor): void;
  /** Chamado uma vez quando o arraste acaba, por qualquer motivo. Não quer dizer confirmar. */
  soltar(): void;
}

/** Os instantes são o `timeStamp` dos eventos de encostar e de soltar. */
export interface Toque {
  comeco: number;
  fim: number;
  comMouse: boolean;
}

/** O que a cena faz com os gestos que não são da câmera. */
export interface Gestos {
  /** Um só dedo ou o botão esquerdo, solto sem arrastar. */
  aoTocar?(ponto: Vetor, toque: Toque): void;
  /** Diz se um toque ali faz algo, para o cursor do mouse sugerir o clique. */
  clicavel?(ponto: Vetor): boolean;
  /** Botão direito do mouse. Se um objeto estava sendo arrastado, o arraste já terminou. */
  aoCancelar?(): void;
  /**
   * Chamado ao encostar, para decidir quem se move se o toque virar arraste.
   * Sem dono, é a câmera. Um toque curto não chama nenhum método do dono.
   */
  capturarArraste?(inicio: Vetor, comMouse: boolean): DonoDoArraste | null;
}

type Gesto =
  | { tipo: 'nenhum' }
  | { tipo: 'espera'; inicio: Vetor; comeco: number; dono: DonoDoArraste | null }
  | { tipo: 'camera' }
  | { tipo: 'objeto'; dono: DonoDoArraste };

/** Câmera livre: arrastar, roda do mouse, pinça, botões e retorno ao enquadramento. */
export class ControleCamera {
  vista: Vista;
  gestos: Gestos = {};
  private inicial: Vista;
  private limites: LimitesZoom;
  /** Enquanto ninguém mexe na câmera, mudar o tamanho da janela reenquadra a garagem. */
  private intocada = true;
  private zoomSuave: { alvo: number; ponto: Vetor } | null = null;
  /** Sem `para`, o destino é o enquadramento inicial, que muda com a janela. */
  private transicao: { de: Vista; para?: Vista; duracao: number; tempo: number } | null = null;
  private readonly ponteiros = new Map<number, Vetor>();
  private gesto: Gesto = { tipo: 'nenhum' };
  /** Onde o mouse está sobre a garagem. */
  private cursor: Vetor | null = null;
  private readonly ouvintes = new AbortController();
  private readonly semAnimacao = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private cenario: Cenario,
  ) {
    this.inicial = enquadrar(cenario.total, cenario.tela, cenario.margens);
    this.limites = limitesZoom(this.inicial.zoom, cenario.densidade);
    this.vista = { ...this.inicial };
    this.ouvirPonteiros();
  }

  /** Solta o canvas, que continua existindo depois da cena. */
  destruir(): void {
    this.ouvintes.abort();
    this.canvas.classList.remove('arrastando', 'clicavel');
  }

  /**
   * Encerra o toque ou o arraste de objeto em curso; o ponteiro só volta a
   * valer depois de solto. A câmera continua, se for ela que está sendo arrastada.
   */
  encerrarArraste(): void {
    const { gesto } = this;
    if (gesto.tipo === 'camera') return;
    this.gesto = { tipo: 'nenhum' };
    this.canvas.classList.remove('arrastando');
    if (gesto.tipo === 'objeto') gesto.dono.soltar();
  }

  /** Solta tudo: quem estava encostado só volta a valer depois de soltar, e o zoom para onde está. */
  interromper(): void {
    this.encerrarArraste();
    this.ponteiros.clear();
    this.gesto = { tipo: 'nenhum' };
    this.canvas.classList.remove('arrastando');
    this.zoomSuave = null;
  }

  /** Chamar quando a janela ou a garagem mudar de tamanho. */
  redefinir(cenario: Cenario): void {
    this.encerrarArraste();
    const densidadeAnterior = this.cenario.densidade;
    this.cenario = cenario;
    this.inicial = enquadrar(cenario.total, cenario.tela, cenario.margens);
    this.limites = limitesZoom(this.inicial.zoom, cenario.densidade);
    this.zoomSuave = null;
    if (this.intocada) {
      this.transicao = null;
      this.vista = { ...this.inicial };
      return;
    }
    const zoom = this.vista.zoom * (cenario.densidade / densidadeAnterior);
    this.vista = limitarVista({ ...this.vista, zoom }, cenario.piso, this.limites);
  }

  atualizar(dt: number): void {
    if (this.transicao) {
      const { de, para = this.inicial, duracao } = this.transicao;
      this.transicao.tempo += dt;
      const t = this.semAnimacao.matches ? 1 : this.transicao.tempo / duracao;
      if (t >= 1) {
        this.vista = { ...para };
        this.transicao = null;
      } else {
        this.vista = interpolar(de, para, t);
      }
    } else if (this.zoomSuave) {
      const { alvo, ponto } = this.zoomSuave;
      const fator = this.semAnimacao.matches ? 1 : 1 - Math.exp(-dt * 16);
      const zoom = this.vista.zoom * (alvo / this.vista.zoom) ** fator;
      const chegou = Math.abs(zoom / alvo - 1) < 0.002;
      this.ajustar(aplicarZoom(this.vista, chegou ? alvo : zoom, ponto, this.cenario.tela));
      if (chegou) this.zoomSuave = null;
    }
    // A cada quadro, porque a garagem e o modo também mudam com o mouse parado.
    const clicavel = this.cursor !== null && (this.gestos.clicavel?.(this.cursor) ?? false);
    this.canvas.classList.toggle('clicavel', clicavel);
  }

  centralizar(): void {
    this.zoomSuave = null;
    this.intocada = true;
    this.transicao = { de: { ...this.vista }, duracao: DURACAO_CENTRALIZAR, tempo: 0 };
  }

  /** Anda na hora, em pixels do canvas. */
  deslocar(dx: number, dy: number): void {
    this.assumirControle();
    this.ajustar(this.deslocada(dx, dy));
  }

  /** Anda com uma transição curta, em pixels do canvas. */
  deslizar(dx: number, dy: number): void {
    this.assumirControle();
    this.zoomSuave = null;
    const para = limitarVista(this.deslocada(dx, dy), this.cenario.piso, this.limites);
    this.transicao = { de: { ...this.vista }, para, duracao: DURACAO_DESLIZAR, tempo: 0 };
  }

  paraMundo(ponto: Vetor): Vetor {
    return telaParaMundo(this.vista, ponto, this.cenario.tela);
  }

  /** Área do mundo em pixels do canvas. */
  paraTela(area: Retangulo): Retangulo {
    return areaNaTela(this.vista, area, this.cenario.tela);
  }

  aproximar(): void {
    this.pedirZoom(FATOR_BOTAO, this.meio());
  }

  afastar(): void {
    this.pedirZoom(1 / FATOR_BOTAO, this.meio());
  }

  get podeAproximar(): boolean {
    return (this.zoomSuave?.alvo ?? this.vista.zoom) < this.limites.maximo * 0.999;
  }

  get podeAfastar(): boolean {
    return (this.zoomSuave?.alvo ?? this.vista.zoom) > this.limites.minimo * 1.001;
  }

  private deslocada(dx: number, dy: number): Vista {
    const { x, y, zoom } = this.vista;
    return { x: x + dx / zoom, y: y + dy / zoom, zoom };
  }

  private meio(): Vetor {
    return { x: this.cenario.tela.largura / 2, y: this.cenario.tela.altura / 2 };
  }

  private assumirControle(): void {
    this.intocada = false;
    this.transicao = null;
  }

  private ajustar(vista: Vista): void {
    this.vista = limitarVista(vista, this.cenario.piso, this.limites);
  }

  private pedirZoom(fator: number, ponto: Vetor): void {
    this.assumirControle();
    const atual = this.zoomSuave?.alvo ?? this.vista.zoom;
    const { minimo, maximo } = this.limites;
    this.zoomSuave = { alvo: Math.min(maximo, Math.max(minimo, atual * fator)), ponto };
  }

  private posicao(e: MouseEvent): Vetor {
    const area = this.canvas.getBoundingClientRect();
    const d = this.cenario.densidade;
    return { x: (e.clientX - area.left) * d, y: (e.clientY - area.top) * d };
  }

  private ouvirPonteiros(): void {
    const c = this.canvas;
    const { signal } = this.ouvintes;
    c.addEventListener('pointerdown', (e) => {
      const meio = e.pointerType === 'mouse' && e.button === 1;
      if ((e.button !== 0 && !meio) || this.ponteiros.size >= 2) return;
      const inicio = this.posicao(e);
      // O botão do meio e a pinça são sempre da câmera e não esperam o limite.
      if (meio || this.ponteiros.size === 1) this.passarParaCamera();
      else {
        const dono = this.gestos.capturarArraste?.(inicio, e.pointerType === 'mouse') ?? null;
        this.gesto = { tipo: 'espera', inicio, comeco: e.timeStamp, dono };
      }
      this.ponteiros.set(e.pointerId, inicio);
      c.setPointerCapture(e.pointerId);
    }, { signal });
    c.addEventListener('pointerleave', () => (this.cursor = null), { signal });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.cursor = this.posicao(e);
      if (this.ponteiros.has(e.pointerId)) this.mover(e, this.posicao(e));
    }, { signal });
    c.addEventListener('pointerup', (e) => {
      if (!this.ponteiros.has(e.pointerId)) return;
      const { gesto } = this;
      this.soltar(e.pointerId);
      if (gesto.tipo !== 'espera') return;
      const toque = { comeco: gesto.comeco, fim: e.timeStamp, comMouse: e.pointerType === 'mouse' };
      this.gestos.aoTocar?.(this.posicao(e), toque);
    }, { signal });
    for (const fim of ['pointercancel', 'lostpointercapture'] as const) {
      c.addEventListener(fim, (e) => this.soltar(e.pointerId), { signal });
    }
    c.addEventListener('mousedown', (e) => {
      // Impede a rolagem automática que o botão do meio aciona no Windows.
      if (e.button === 1) e.preventDefault();
      if (e.button === 2) {
        this.encerrarArraste();
        this.gestos.aoCancelar?.();
      }
    }, { signal });
    // Depois de um toque o navegador simula um clique de mouse no mesmo ponto, que tiraria o
    // foco da HUD recém-aberta ou acionaria o botão que tivesse surgido debaixo do dedo.
    c.addEventListener('touchend', (e) => {
      if (e.cancelable) e.preventDefault();
    }, { passive: false, signal });
    c.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    window.addEventListener('blur', () => this.encerrarArraste(), { signal });
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const pixels = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 33;
        // Na pinça do touchpad os valores são bem menores e chegam com ctrlKey.
        const sensibilidade = SENSIBILIDADE_RODA * (e.ctrlKey ? 5 : 1);
        this.pedirZoom(Math.exp(-pixels * sensibilidade), this.posicao(e));
      },
      { passive: false, signal },
    );
  }

  private mover(e: PointerEvent, ponto: Vetor): void {
    const id = e.pointerId;
    if (this.gesto.tipo === 'espera') {
      const { inicio, dono } = this.gesto;
      const css = e.pointerType === 'mouse' ? LIMITE_MOUSE : LIMITE_TOQUE;
      const limite = css * this.cenario.densidade;
      const distancia = Math.hypot(ponto.x - inicio.x, ponto.y - inicio.y);
      if (distancia > limite && dono) {
        this.gesto = { tipo: 'objeto', dono };
        this.canvas.classList.add('arrastando');
      } else if (distancia > limite) {
        this.passarParaCamera();
        // Desconta o limite, para a câmera partir do lugar em vez de pular até o dedo.
        this.ponteiros.set(id, {
          x: inicio.x + ((ponto.x - inicio.x) * limite) / distancia,
          y: inicio.y + ((ponto.y - inicio.y) * limite) / distancia,
        });
      }
    }
    if (this.gesto.tipo === 'camera') {
      this.arrastar(id, ponto);
    } else {
      this.ponteiros.set(id, ponto); // a pinça parte daqui se chegar outro dedo
      if (this.gesto.tipo === 'objeto') this.gesto.dono.mover(ponto);
    }
  }

  private passarParaCamera(): void {
    this.encerrarArraste();
    this.gesto = { tipo: 'camera' };
    this.canvas.classList.add('arrastando');
  }

  private soltar(id: number): void {
    if (!this.ponteiros.delete(id) || this.ponteiros.size > 0) return;
    this.encerrarArraste();
    this.gesto = { tipo: 'nenhum' };
    this.canvas.classList.remove('arrastando');
  }

  /** Um ponteiro arrasta. Com dois, o gesto arrasta e muda o zoom ao mesmo tempo. */
  private arrastar(id: number, novo: Vetor): void {
    const anterior = this.ponteiros.get(id)!;
    const outro = [...this.ponteiros].find(([chave]) => chave !== id)?.[1];
    this.ponteiros.set(id, novo);
    if (novo.x === anterior.x && novo.y === anterior.y) return;
    this.assumirControle();
    this.zoomSuave = null;

    let vista = this.vista;
    const peso = outro ? 0.5 : 1; // com dois dedos, vale o deslocamento do ponto médio
    vista = {
      x: vista.x - ((novo.x - anterior.x) * peso) / vista.zoom,
      y: vista.y - ((novo.y - anterior.y) * peso) / vista.zoom,
      zoom: vista.zoom,
    };
    if (outro) {
      const antes = Math.hypot(anterior.x - outro.x, anterior.y - outro.y);
      const depois = Math.hypot(novo.x - outro.x, novo.y - outro.y);
      if (antes > 1 && depois > 1) {
        const { minimo, maximo } = this.limites;
        const zoom = Math.min(maximo, Math.max(minimo, (vista.zoom * depois) / antes));
        const meio = { x: (novo.x + outro.x) / 2, y: (novo.y + outro.y) / 2 };
        vista = aplicarZoom(vista, zoom, meio, this.cenario.tela);
      }
    }
    this.ajustar(vista);
  }
}
