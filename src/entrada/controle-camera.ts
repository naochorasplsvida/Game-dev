import type { Retangulo, Vetor } from '../regras/geometria';
import {
  aplicarZoom, enquadrar, interpolar, limitarVista, limitesZoom,
  type LimitesZoom, type Margens, type Tela, type Vista,
} from '../regras/camera';

const DURACAO_CENTRALIZAR = 0.45;
const FATOR_BOTAO = 1.3;
const SENSIBILIDADE_RODA = 0.0016;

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

/** Câmera livre: arrastar, roda do mouse, pinça, botões e retorno ao enquadramento. */
export class ControleCamera {
  vista: Vista;
  private inicial: Vista;
  private limites: LimitesZoom;
  /** Enquanto ninguém mexe na câmera, mudar o tamanho da janela reenquadra a garagem. */
  private intocada = true;
  private zoomSuave: { alvo: number; ponto: Vetor } | null = null;
  private retorno: { de: Vista; tempo: number } | null = null;
  private readonly ponteiros = new Map<number, Vetor>();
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

  /** Chamar quando a janela ou a garagem mudar de tamanho. */
  redefinir(cenario: Cenario): void {
    const densidadeAnterior = this.cenario.densidade;
    this.cenario = cenario;
    this.inicial = enquadrar(cenario.total, cenario.tela, cenario.margens);
    this.limites = limitesZoom(this.inicial.zoom, cenario.densidade);
    this.zoomSuave = null;
    if (this.intocada) {
      this.retorno = null;
      this.vista = { ...this.inicial };
      return;
    }
    const zoom = this.vista.zoom * (cenario.densidade / densidadeAnterior);
    this.vista = limitarVista({ ...this.vista, zoom }, cenario.piso, this.limites);
  }

  atualizar(dt: number): void {
    if (this.retorno) {
      this.retorno.tempo += dt;
      const t = this.semAnimacao.matches ? 1 : this.retorno.tempo / DURACAO_CENTRALIZAR;
      if (t >= 1) {
        this.vista = { ...this.inicial };
        this.retorno = null;
      } else {
        this.vista = interpolar(this.retorno.de, this.inicial, t);
      }
    } else if (this.zoomSuave) {
      const { alvo, ponto } = this.zoomSuave;
      const fator = this.semAnimacao.matches ? 1 : 1 - Math.exp(-dt * 16);
      const zoom = this.vista.zoom * (alvo / this.vista.zoom) ** fator;
      const chegou = Math.abs(zoom / alvo - 1) < 0.002;
      this.ajustar(aplicarZoom(this.vista, chegou ? alvo : zoom, ponto, this.cenario.tela));
      if (chegou) this.zoomSuave = null;
    }
  }

  centralizar(): void {
    this.zoomSuave = null;
    this.intocada = true;
    this.retorno = { de: { ...this.vista }, tempo: 0 };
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

  private meio(): Vetor {
    return { x: this.cenario.tela.largura / 2, y: this.cenario.tela.altura / 2 };
  }

  private assumirControle(): void {
    this.intocada = false;
    this.retorno = null;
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
    c.addEventListener('pointerdown', (e) => {
      // Mouse: botão esquerdo ou do meio. O direito fica reservado para cancelar ações.
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
      if (this.ponteiros.size >= 2) return;
      this.ponteiros.set(e.pointerId, this.posicao(e));
      c.setPointerCapture(e.pointerId);
      c.classList.add('arrastando');
    });
    c.addEventListener('pointermove', (e) => {
      if (this.ponteiros.has(e.pointerId)) this.arrastar(e.pointerId, this.posicao(e));
    });
    for (const fim of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      c.addEventListener(fim, (e) => {
        this.ponteiros.delete(e.pointerId);
        if (this.ponteiros.size === 0) c.classList.remove('arrastando');
      });
    }
    // Impede a rolagem automática que o botão do meio aciona no Windows.
    c.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const pixels = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 33;
        // Na pinça do touchpad os valores são bem menores e chegam com ctrlKey.
        const sensibilidade = SENSIBILIDADE_RODA * (e.ctrlKey ? 5 : 1);
        this.pedirZoom(Math.exp(-pixels * sensibilidade), this.posicao(e));
      },
      { passive: false },
    );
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
