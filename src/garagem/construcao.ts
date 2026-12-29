import type Phaser from 'phaser';
import type { ControleCamera, DonoDoArraste } from '../entrada/controle-camera';
import type { Joystick } from '../entrada/joystick';
import { EIXOS, emCampoDeTexto, type Teclado } from '../entrada/teclado';
import type { HudConstrucao } from '../hud/hud-construcao';
import { rolagemNaBorda, type Tela } from '../regras/camera';
import { retanguloDe, type Objeto } from '../regras/construcao';
import { CELULA, areaPiso } from '../regras/garagem';
import type { Retangulo, Vetor } from '../regras/geometria';
import { ModoConstrucao, type EstadoConstrucao } from '../regras/modo-construcao';
import type { Partida } from '../regras/partida';
import { deslocamentoParaMostrar } from '../regras/espaco-tela';
import { Marcas } from './marcas';
import { Moveis, profundidade } from './moveis';

/** Medidas em pixels CSS. */
const TOQUE_MINIMO = 44;
const FAIXA_BORDA = { mouse: 24, toque: 40 };
const VELOCIDADE_BORDA = { suave: 480, constante: 240 };

export interface Ambiente {
  cena: Phaser.Scene;
  partida: Partida;
  camera: ControleCamera;
  teclado: Teclado;
  joystick: Joystick;
  hud: HudConstrucao;
  densidade: () => number;
  /** Os objetos ou a posição do personagem mudaram na partida. */
  aoConfirmar: () => void;
}

/** Ponteiro que encostou no móvel. Vale desde o toque, antes de ele virar arraste. */
interface Pega {
  ponteiro: Vetor;
  /** Ponto do móvel sob o ponteiro, a partir do centro. */
  pegada: Vetor;
  comMouse: boolean;
  arrastando: boolean;
}

/** Liga gestos, teclas, HUD e desenho às regras do modo de construção. */
export class Construcao {
  readonly modo: ModoConstrucao;
  readonly moveis: Moveis;
  private readonly marcas: Marcas;
  private readonly ouvintes = new AbortController();
  private readonly semAnimacao = window.matchMedia('(prefers-reduced-motion: reduce)');
  private pega: Pega | null = null;

  constructor(private readonly amb: Ambiente) {
    this.modo = new ModoConstrucao(amb.partida);
    this.moveis = new Moveis(amb.cena);
    this.marcas = new Marcas(amb.cena);

    amb.camera.gestos = {
      aoTocar: (ponto) => this.tocar(ponto),
      aoCancelar: () => {
        if (this.modo.ativo) this.voltar();
      },
      capturarArraste: (inicio, comMouse) => this.capturar(inicio, comMouse),
    };
    amb.hud.ligar({
      alternar: () => this.alternar(),
      selecionar: (id) => {
        this.mudar(() => this.modo.selecionar(id));
        if (this.modo.estado.tipo === 'selecionado') this.trazerParaATela(this.modo.estado.objeto);
      },
      mover: () => this.mudar(() => this.modo.comecarAMover()),
      voltar: () => this.voltar(),
      girar: () => this.girar(),
      confirmar: () => this.confirmar(),
    });
    window.addEventListener('keydown', (e) => this.tecla(e), { signal: this.ouvintes.signal });
    this.mostrar({ tipo: 'normal' });
  }

  destruir(): void {
    this.ouvintes.abort();
  }

  /** Chamar a cada quadro, antes de a câmera ser aplicada. */
  atualizar(dt: number): void {
    if (!this.pega?.arrastando) return;
    this.rolarNaBorda(this.pega, dt);
    this.seguirPonteiro();
  }

  /** Chamar a cada quadro, com a câmera já no lugar. */
  desenhar(): void {
    const { estado } = this.modo;
    const { camera, hud, partida } = this.amb;
    const css = this.amb.densidade();
    const px = css / camera.vista.zoom;
    this.marcas.desenhar(estado, partida.garagem, px);
    this.moveis.contornar(estado.tipo === 'selecionado' ? estado.objeto : null, px * 2);
    if (estado.tipo === 'normal') return;
    hud.posicionar(
      partida.objetos.map((o) => ({ id: o.id, area: this.areaCss(this.moveis.area(o)) })),
      this.telaCss(),
    );
  }

  private alternar(): void {
    this.mudar(() => this.modo.alternar());
  }

  private voltar(): void {
    this.mudar(() => this.modo.voltar());
  }

  private girar(): void {
    this.seguirPonteiro();
    this.mudar(() => this.modo.girar());
    this.segurarDeNovo();
  }

  private confirmar(): void {
    this.seguirPonteiro();
    const { estado } = this.modo;
    if (estado.tipo !== 'movendo') return;
    let confirmou = false;
    this.mudar(() => (confirmou = this.modo.confirmar()));
    if (confirmou) this.amb.aoConfirmar();
    else this.amb.hud.recusar(estado.validade);
  }

  /** Aplica uma ação às regras e, se algo mudou, mostra o resultado. */
  private mudar(acao: () => void): void {
    const antes = this.modo.estado;
    acao();
    const { estado } = this.modo;
    if (estado === antes) return;
    if (estado.tipo !== 'movendo') this.amb.camera.encerrarArraste();
    if (antes.tipo === 'normal' || estado.tipo === 'normal') {
      // Uma tecla de andar já pressionada não vale nem ao entrar nem ao sair.
      this.amb.teclado.soltar();
      this.amb.joystick.soltar();
    }
    this.mostrar(antes);
    const desfez = antes.tipo === 'movendo' && (estado.tipo === 'selecionado' || estado.tipo === 'normal');
    if (desfez && !this.semAnimacao.matches) this.moveis.deslizar(antes.previa);
  }

  private mostrar(antes: EstadoConstrucao): void {
    const { estado } = this.modo;
    this.moveis.mostrar(this.amb.partida.objetos, estado.tipo === 'movendo' ? estado.previa : null);
    this.amb.hud.mostrar(estado, antes, this.amb.partida.objetos);
  }

  private tocar(ponto: Vetor): void {
    const { estado } = this.modo;
    if (estado.tipo !== 'construcao' && estado.tipo !== 'selecionado') return;
    const alvo = this.objetoEm(ponto);
    if (!alvo) {
      if (estado.tipo === 'selecionado') this.voltar();
    } else if (estado.tipo === 'construcao' || estado.objeto.id !== alvo.id) {
      this.mudar(() => this.modo.selecionar(alvo.id));
    }
  }

  /** O objeto desenhado mais à frente sob o ponto da tela. */
  private objetoEm(ponto: Vetor): Objeto | undefined {
    return this.amb.partida.objetos
      .filter((o) => this.acerta(o, ponto))
      .sort((a, b) => profundidade(b) - profundidade(a))[0];
  }

  private acerta(o: Objeto, ponto: Vetor): boolean {
    const r = this.amb.camera.paraTela(this.moveis.area(o));
    const minimo = TOQUE_MINIMO * this.amb.densidade();
    const sobraX = Math.max(0, minimo - r.largura) / 2;
    const sobraY = Math.max(0, minimo - r.altura) / 2;
    return (
      ponto.x >= r.x - sobraX && ponto.x <= r.x + r.largura + sobraX &&
      ponto.y >= r.y - sobraY && ponto.y <= r.y + r.altura + sobraY
    );
  }

  private capturar(inicio: Vetor, comMouse: boolean): DonoDoArraste | null {
    const { estado } = this.modo;
    if (estado.tipo !== 'movendo' || !this.acerta(estado.previa, inicio)) return null;
    const pega: Pega = {
      ponteiro: inicio, pegada: this.pegadaEm(inicio, estado.previa), comMouse, arrastando: false,
    };
    this.pega = pega;
    return {
      mover: (ponteiro) => {
        pega.ponteiro = ponteiro;
        pega.arrastando = true;
      },
      soltar: () => {
        this.seguirPonteiro(); // o último movimento pode ter chegado depois do último quadro
        this.pega = null;
      },
    };
  }

  private pegadaEm(ponteiro: Vetor, o: Objeto): Vetor {
    const mundo = this.amb.camera.paraMundo(ponteiro);
    const r = retanguloDe(o);
    return { x: mundo.x - r.x - r.largura / 2, y: mundo.y - r.y - r.altura / 2 };
  }

  /** Depois de girar ou de usar as setas com o móvel seguro, ele não volta para o ponteiro. */
  private segurarDeNovo(): void {
    const { estado } = this.modo;
    if (!this.pega || estado.tipo !== 'movendo') return;
    this.pega.pegada = this.pegadaEm(this.pega.ponteiro, estado.previa);
  }

  private rolarNaBorda({ ponteiro, comMouse }: Pega, dt: number): void {
    const { camera, partida, densidade } = this.amb;
    const faixa = (comMouse ? FAIXA_BORDA.mouse : FAIXA_BORDA.toque) * densidade();
    const piso = camera.paraTela(areaPiso(partida.garagem));
    const rolagem = rolagemNaBorda(ponteiro, piso, this.telaCanvas(), faixa);
    if (rolagem.x === 0 && rolagem.y === 0) return;
    const reduzir = this.semAnimacao.matches;
    const velocidade = (reduzir ? VELOCIDADE_BORDA.constante : VELOCIDADE_BORDA.suave) * densidade();
    const passo = (v: number): number => (reduzir ? Math.sign(v) : v) * velocidade * dt;
    camera.deslocar(passo(rolagem.x), passo(rolagem.y));
  }

  /** Refeito a cada quadro: o móvel segue o ponteiro mesmo quando é a câmera que se mexe. */
  private seguirPonteiro(): void {
    const { estado } = this.modo;
    if (!this.pega?.arrastando || estado.tipo !== 'movendo') return;
    const { ponteiro, pegada } = this.pega;
    const mundo = this.amb.camera.paraMundo(ponteiro);
    const { largura, altura } = retanguloDe(estado.previa);
    // Somar zero troca o -0 que o arredondamento pode dar.
    this.levarPara(
      Math.round((mundo.x - pegada.x - largura / 2) / CELULA) + 0,
      Math.round((mundo.y - pegada.y - altura / 2) / CELULA) + 0,
    );
  }

  private levarPara(coluna: number, linha: number): void {
    this.mudar(() => this.modo.levarPara(coluna, linha));
  }

  private tecla(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || emCampoDeTexto(e)) return;
    const passo = EIXOS[e.code];
    if (passo) this.seguirPonteiro();
    const { estado } = this.modo;
    if (passo) {
      if (estado.tipo !== 'movendo') return;
      this.levarPara(estado.previa.coluna + passo[0], estado.previa.linha + passo[1]);
      this.segurarDeNovo();
      if (this.modo.estado.tipo === 'movendo') this.trazerParaATela(this.modo.estado.previa);
      return;
    }
    const emBotao = e.target instanceof HTMLButtonElement;
    if (e.repeat) {
      // Segurar Enter em um botão o acionaria de novo a cada repetição.
      if (e.key === 'Enter' && this.modo.ativo) e.preventDefault();
    } else if (e.code === 'KeyB') this.alternar();
    else if (e.code === 'KeyR') this.girar();
    else if (e.key === 'Enter' && !emBotao && estado.tipo === 'movendo') {
      e.preventDefault(); // confirmar leva o foco ao botão do móvel, que este Enter acionaria
      this.confirmar();
    }
    // Quando Esc fecha o painel de controles, a HUD o marca como já usado.
    else if (e.key === 'Escape' && this.modo.ativo && !e.defaultPrevented) this.voltar();
  }

  /** Com o teclado, a câmera desliza o mínimo para a base ficar à vista. */
  private trazerParaATela(o: Objeto): void {
    const base = this.areaCss(retanguloDe(o));
    const d = deslocamentoParaMostrar(base, this.telaCss(), this.amb.hud.ocupados());
    const css = this.amb.densidade();
    if (d.x !== 0 || d.y !== 0) this.amb.camera.deslizar(-d.x * css, -d.y * css);
  }

  private telaCanvas(): Tela {
    const { width: largura, height: altura } = this.amb.cena.scale.gameSize;
    return { largura, altura };
  }

  private telaCss(): Tela {
    const { largura, altura } = this.telaCanvas();
    const css = this.amb.densidade();
    return { largura: largura / css, altura: altura / css };
  }

  private areaCss(area: Retangulo): Retangulo {
    const r = this.amb.camera.paraTela(area);
    const css = this.amb.densidade();
    return { x: r.x / css, y: r.y / css, largura: r.largura / css, altura: r.altura / css };
  }
}
