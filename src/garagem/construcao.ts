import type Phaser from 'phaser';
import type { ControleCamera, DonoDoArraste, Gestos } from '../entrada/controle-camera';
import type { Joystick } from '../entrada/joystick';
import { EIXOS, emCampoDeTexto, type Teclado } from '../entrada/teclado';
import type { HudConstrucao } from '../hud/hud-construcao';
import type { HudContextual } from '../hud/hud-contextual';
import { deveIgnorar, protegerTudo } from '../hud/pecas';
import { rolagemNaBorda } from '../regras/camera';
import { retanguloDe, type Objeto } from '../regras/construcao';
import type { Reserva } from '../regras/espaco-tela';
import { CELULA, areaPiso } from '../regras/garagem';
import type { Vetor } from '../regras/geometria';
import { ModoConstrucao, type EstadoConstrucao } from '../regras/modo-construcao';
import type { Partida } from '../regras/partida';
import { Marcas } from './marcas';
import type { Moveis } from './moveis';
import type { NaTela } from './na-tela';
import { areaDoPersonagem } from './personagem';

/** Medidas em pixels CSS. */
const FAIXA_BORDA = { mouse: 24, toque: 40 };
const VELOCIDADE_BORDA = { suave: 480, constante: 240 };
/** Área livre da HUD em tela baixa, sem o painel de canto e o botão Sair. */
const RESERVA_BAIXA: Reserva = { esquerda: 146, topo: 66, direita: 104, base: 12 };

export interface Ambiente {
  cena: Phaser.Scene;
  partida: Partida;
  camera: ControleCamera;
  teclado: Teclado;
  joystick: Joystick;
  hud: HudConstrucao;
  contextual: HudContextual;
  moveis: Moveis;
  naTela: NaTela;
  /** O modo vai ligar; o que o jogador fazia fora dele acaba aqui. */
  aoEntrar: () => void;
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
  /** Só valem com o modo ativo. */
  readonly gestos: Gestos = {
    aoTocar: (ponto) => this.tocar(ponto),
    aoCancelar: () => this.voltar(),
    // Ao mover, um toque curto não faz nada: o móvel e a garagem só se arrastam.
    clicavel: (ponto) => this.modo.estado.tipo !== 'movendo' && Boolean(this.amb.naTela.objetoEm(ponto)),
    capturarArraste: (inicio, comMouse) => this.capturar(inicio, comMouse),
  };
  private readonly marcas: Marcas;
  private readonly ouvintes = new AbortController();
  private readonly semAnimacao = window.matchMedia('(prefers-reduced-motion: reduce)');
  private pega: Pega | null = null;
  /** A pergunta "Desistir da compra?" está aberta. O móvel não se mexe até a resposta. */
  private perguntando = false;

  constructor(private readonly amb: Ambiente) {
    this.modo = new ModoConstrucao(amb.partida);
    this.marcas = new Marcas(amb.cena);

    amb.hud.ligar({
      alternar: () => this.alternar(),
      mover: () => this.mudar(() => this.modo.comecarAMover()),
      voltar: () => this.voltar(),
      girar: () => this.girar(),
      confirmar: () => this.confirmar(),
      desistir: () => this.desistir(),
      continuar: () => this.perguntar(false),
    });
    window.addEventListener('keydown', (e) => this.tecla(e), { signal: this.ouvintes.signal });
    this.mostrar({ tipo: 'normal' });
  }

  /** Móvel escolhido com o teclado. */
  selecionar(id: number): void {
    this.mudar(() => this.modo.selecionar(id));
    if (this.modo.estado.tipo === 'selecionado') this.amb.naTela.trazer(this.modo.estado.objeto);
  }

  /** Começa a pôr no lugar o produto que acabou de ser comprado. */
  colocarCompra(): void {
    this.mudar(() => this.modo.colocarCompra());
    const { estado } = this.modo;
    if (estado.tipo !== 'movendo') return;
    protegerTudo();
    this.amb.hud.comecarCompra(estado.previa, this.amb.partida.dinheiro);
    this.amb.naTela.trazer(estado.previa);
  }

  desfazerSelecao(): void {
    if (this.modo.estado.tipo === 'selecionado') this.voltar();
  }

  /** O móvel que deve aparecer contornado. */
  get contornado(): Objeto | null {
    return this.modo.estado.tipo === 'selecionado' ? this.modo.estado.objeto : null;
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
    const { contextual, moveis, naTela, partida } = this.amb;
    this.marcas.desenhar(estado, partida.garagem, naTela.px);
    if (estado.tipo !== 'selecionado') return;
    contextual.posicionar(
      naTela.areaCss(moveis.area(estado.objeto)),
      naTela.areaCss(areaDoPersonagem(partida.personagem)),
      naTela.telaCss(),
      RESERVA_BAIXA,
    );
  }

  private alternar(): void {
    if (this.colocando) this.perguntar(!this.perguntando);
    else this.mudar(() => this.modo.alternar());
  }

  /** Com uma compra, pergunta antes: Esc, B e botão direito são gestos de reflexo. */
  private voltar(): void {
    if (this.colocando) this.perguntar(!this.perguntando);
    else this.mudar(() => this.modo.voltar());
  }

  private get colocando(): boolean {
    return this.modo.estado.tipo === 'movendo' && !this.modo.estado.objeto;
  }

  private perguntar(sim: boolean): void {
    if (!this.colocando || sim === this.perguntando) return;
    this.seguirPonteiro();
    this.amb.camera.encerrarArraste();
    this.perguntando = sim;
    protegerTudo();
    if (sim) this.amb.hud.perguntar(this.amb.partida.compraPendente?.preco ?? 0);
    else this.amb.hud.retomar();
  }

  private desistir(): void {
    const devolvido = this.amb.partida.compraPendente?.preco ?? 0;
    if (!this.colocando) return;
    this.mudar(() => this.modo.voltar());
    this.terminarCompra(null, devolvido);
  }

  private terminarCompra(colocado: Objeto | null, devolvido: number): void {
    protegerTudo();
    const { dinheiro: saldo, objetos } = this.amb.partida;
    this.amb.hud.terminarCompra({ colocado, devolvido, saldo }, objetos);
  }

  private girar(): void {
    if (this.perguntando) return;
    this.seguirPonteiro();
    this.mudar(() => this.modo.girar());
    this.segurarDeNovo();
  }

  private confirmar(): void {
    if (this.perguntando) return;
    this.seguirPonteiro();
    const { estado } = this.modo;
    if (estado.tipo !== 'movendo') return;
    let confirmou = false;
    this.mudar(() => (confirmou = this.modo.confirmar()));
    if (!confirmou) {
      this.amb.hud.recusar();
      return;
    }
    this.amb.aoConfirmar();
    if (!estado.objeto) this.terminarCompra(estado.previa, 0);
  }

  /** Aplica uma ação às regras e, se algo mudou, mostra o resultado. */
  private mudar(acao: () => void): void {
    const antes = this.modo.estado;
    acao();
    const { estado } = this.modo;
    if (estado === antes) return;
    if (estado.tipo !== 'movendo') {
      this.perguntando = false;
      this.amb.camera.encerrarArraste();
    }
    if (antes.tipo === 'normal' || estado.tipo === 'normal') {
      // Uma tecla de andar já pressionada não vale nem ao entrar nem ao sair.
      this.amb.teclado.soltar();
      this.amb.joystick.soltar();
    }
    if (antes.tipo === 'normal') this.amb.aoEntrar();
    this.mostrar(antes);
    const desfez = antes.tipo === 'movendo' && antes.objeto && (estado.tipo === 'selecionado' || estado.tipo === 'normal');
    if (desfez && !this.semAnimacao.matches) this.amb.moveis.deslizar(antes.previa);
  }

  private mostrar(antes: EstadoConstrucao): void {
    const { estado } = this.modo;
    this.amb.moveis.mostrar(this.amb.partida.objetos, estado.tipo === 'movendo' ? estado.previa : null);
    this.amb.hud.mostrar(estado, antes, this.amb.partida.objetos);
  }

  private tocar(ponto: Vetor): void {
    const { estado } = this.modo;
    if (estado.tipo !== 'construcao' && estado.tipo !== 'selecionado') return;
    const alvo = this.amb.naTela.objetoEm(ponto);
    if (!alvo) {
      if (estado.tipo === 'selecionado') this.voltar();
    } else if (estado.tipo === 'construcao' || estado.objeto.id !== alvo.id) {
      this.mudar(() => this.modo.selecionar(alvo.id));
    }
  }

  private capturar(inicio: Vetor, comMouse: boolean): DonoDoArraste | null {
    const { estado } = this.modo;
    if (estado.tipo !== 'movendo' || this.perguntando) return null;
    if (!this.amb.naTela.acerta(estado.previa, inicio)) return null;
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
    const { camera, partida, naTela } = this.amb;
    const faixa = (comMouse ? FAIXA_BORDA.mouse : FAIXA_BORDA.toque) * naTela.densidade();
    const piso = camera.paraTela(areaPiso(partida.garagem));
    const rolagem = rolagemNaBorda(ponteiro, piso, naTela.telaCanvas(), faixa);
    if (rolagem.x === 0 && rolagem.y === 0) return;
    const reduzir = this.semAnimacao.matches;
    const velocidade = (reduzir ? VELOCIDADE_BORDA.constante : VELOCIDADE_BORDA.suave) * naTela.densidade();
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
      if (estado.tipo !== 'movendo' || this.perguntando) return;
      this.levarPara(estado.previa.coluna + passo[0], estado.previa.linha + passo[1]);
      this.segurarDeNovo();
      if (this.modo.estado.tipo === 'movendo') this.amb.naTela.trazer(this.modo.estado.previa);
      return;
    }
    const emBotao = e.target instanceof HTMLButtonElement;
    if (e.repeat) return;
    if (e.code === 'KeyB') this.alternar();
    else if (e.code === 'KeyR') this.girar();
    else if (e.key === 'Enter' && !emBotao && estado.tipo === 'movendo') {
      e.preventDefault(); // confirmar leva o foco ao botão do móvel, que este Enter acionaria
      if (!deveIgnorar(e.timeStamp)) this.confirmar();
    }
    // Quando Esc fecha o painel de controles, a HUD o marca como já usado.
    else if (e.key === 'Escape' && this.modo.ativo && !e.defaultPrevented) this.voltar();
  }
}
