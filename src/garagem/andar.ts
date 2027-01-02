import type Phaser from 'phaser';
import type { ControleCamera, Gestos, Toque } from '../entrada/controle-camera';
import { EIXOS, emCampoDeTexto } from '../entrada/teclado';
import type { BotoesMoveis } from '../hud/botoes-moveis';
import type { Fim, HudAndar, SituacaoDoComputador } from '../hud/hud-andar';
import type { HudContextual } from '../hud/hud-contextual';
import { protegerTudo } from '../hud/pecas';
import { contem, direcaoDeUso, type Objeto } from '../regras/construcao';
import type { Reserva } from '../regras/espaco-tela';
import { areaPiso } from '../regras/garagem';
import { unir, type Retangulo, type Vetor } from '../regras/geometria';
import { ModoAndar, type EstadoAndar } from '../regras/modo-andar';
import type { Partida } from '../regras/partida';
import { andamento } from '../regras/trabalhos';
import type { DesenhoCarro } from './carro';
import { MarcaDestino } from './marca-destino';
import type { Moveis } from './moveis';
import type { NaTela } from './na-tela';
import { areaDoPersonagem, type Personagem } from './personagem';

/** Área livre da HUD em tela baixa, sem o direcional e os controles de câmera. */
const RESERVA_BAIXA: Reserva = { esquerda: 158, topo: 66, direita: 66, base: 12 };

/**
 * Quanto o segundo toque pode demorar, em ms, e se afastar do primeiro, em pixels
 * CSS. O mouse é preciso, e meio segundo é o padrão dos sistemas; o dedo erra mais.
 */
const DUPLO = {
  mouse: { tempo: 500, distancia: 6 },
  toque: { tempo: 400, distancia: 30 },
};

/** O último toque que escolheu um lugar no chão. */
interface ToqueNoChao {
  /** O estado que ele deixou. Se já for outro, algo aconteceu no meio e não há mais duplo. */
  estado: EstadoAndar;
  /** No mundo, para a câmera também não poder ter se mexido. */
  ponto: Vetor;
  instante: number;
  limites: { tempo: number; distancia: number };
}

export interface Ambiente {
  cena: Phaser.Scene;
  partida: Partida;
  personagem: Personagem;
  camera: ControleCamera;
  moveis: Moveis;
  naTela: NaTela;
  carro: DesenhoCarro;
  hud: HudAndar;
  botoes: BotoesMoveis;
  contextual: HudContextual;
  /** Direção pedida pelas teclas ou pelo direcional. */
  comando: () => Vetor;
  /** Onde está, na tela em pixels CSS, o progresso acima do computador. */
  progressoDe: (computador: number) => Retangulo | null;
  /** O personagem vai sair de onde está, para um computador ou, com nulo, para outro lugar. */
  aoPartir: (computador: number | null) => void;
  /** Ele chegou ao computador para onde ia. */
  aoChegar: (computador: number) => void;
  /** Esc sem nada escolhido. */
  aoLevantar: () => void;
  aoAbrirTrabalhos: (computador: number) => void;
  aoVenderCarro: () => void;
}

/** Liga gestos, teclas, HUD e desenho à escolha de um lugar, do computador ou do carro, e à caminhada. */
export class Andar {
  readonly modo: ModoAndar;
  /** Só valem fora do modo de construção. */
  readonly gestos: Gestos = {
    aoTocar: (ponto, toque) => this.tocar(ponto, toque),
    aoCancelar: () => this.desistir(),
    clicavel: (ponto) => this.clicavel(ponto),
  };
  private readonly marca: MarcaDestino;
  private ultimo: ToqueNoChao | null = null;
  /** O que as opções do computador mostram agora. */
  private situacao: SituacaoDoComputador = 'sem-trabalho';
  private readonly ouvintes = new AbortController();

  constructor(private readonly amb: Ambiente) {
    this.modo = new ModoAndar(amb.partida);
    this.marca = new MarcaDestino(amb.cena);
    amb.hud.ligar({
      andar: () => this.andar(),
      encerrar: () => this.desistir(),
      continuarTrabalho: () => this.irAoComputador(this.contornado?.id ?? null),
      abrirTrabalhos: () => {
        if (this.contornado) amb.aoAbrirTrabalhos(this.contornado.id);
      },
      venderCarro: () => amb.aoVenderCarro(),
      repetir: ({ x, y }, instante) => {
        const css = amb.naTela.densidade();
        return this.repetir(amb.camera.paraMundo({ x: x * css, y: y * css }), instante);
      },
    });
    window.addEventListener('keydown', (e) => this.tecla(e), { signal: this.ouvintes.signal });
  }

  destruir(): void {
    this.ouvintes.abort();
  }

  /** Móvel escolhido com o teclado. */
  selecionar(id: number): void {
    this.escolher(() => this.modo.escolherObjeto(id));
    if (this.modo.estado.tipo === 'destino' && this.contornado) this.amb.naTela.trazer(this.contornado);
  }

  selecionarCarro(): void {
    this.escolher(() => this.modo.escolherCarro());
  }

  /** Vai trabalhar no computador pedido ou, sem pedido, no mais perto. */
  irAoComputador(pedido: number | null): void {
    const foi = this.modo.irAoComputador(pedido);
    if (foi) this.partir();
    else if (this.contornado) this.mostrarComputador(this.contornado, 'sem-caminho');
  }

  /** O jogador fez outra coisa: assumiu o controle ou entrou na construção. */
  interromper(): void {
    this.encerrar('comando manual');
  }

  /** O móvel que deve aparecer contornado. */
  get contornado(): Objeto | null {
    return this.modo.alvo;
  }

  /** Move o personagem se ele estiver andando sozinho, e diz se moveu. */
  atualizar(dt: number, obstaculos: readonly Retangulo[]): boolean {
    if (this.emComandoManual()) this.interromper();
    const { hud, personagem } = this.amb;
    const alvo = this.contornado;
    const passo = this.modo.avancar(personagem.posicao, dt, obstaculos);
    if (!passo) return false;
    personagem.ir(passo.posicao, passo.sentido, dt);
    if (passo.situacao !== 'andando') hud.pararVaiSumir();
    if (passo.situacao === 'chegou') {
      if (alvo) personagem.orientacao.atual = direcaoDeUso(alvo);
      hud.mostrarFim(alvo && this.amb.botoes.botao(alvo.id), 'chegou');
      if (alvo) this.amb.aoChegar(alvo.id);
    } else if (this.modo.estado.tipo === 'destino') {
      this.mostrarSemCaminho(this.modo.estado);
    }
    return true;
  }

  /** Chamar a cada quadro, com a câmera já no lugar. */
  desenhar(dt: number): void {
    const { estado } = this.modo;
    const { contextual, moveis, naTela } = this.amb;
    const { px } = naTela;
    // A caminho do computador, só o contorno: a marca ficaria meio escondida pela cadeira.
    const comMarca = (estado.tipo === 'andando' || (estado.tipo === 'destino' && estado.haCaminho)) && !estado.objeto;
    this.marca.desenhar(comMarca ? estado.ponto : null, px, dt);
    if (estado.tipo === 'livre' || estado.tipo === 'andando') return;
    let alvo: Retangulo;
    if (estado.tipo === 'carro') alvo = naTela.areaCss(this.amb.carro.area());
    else if (estado.objeto) {
      const progresso = this.amb.progressoDe(estado.objeto.id);
      alvo = naTela.areaCss(moveis.area(estado.objeto));
      if (progresso) alvo = unir(alvo, progresso);
      this.atualizarComputador(estado.objeto);
    } else alvo = naTela.areaCss(MarcaDestino.area(estado.ponto, px));
    contextual.posicionar(
      alvo,
      naTela.areaCss(areaDoPersonagem(this.amb.personagem.posicao)),
      naTela.telaCss(),
      RESERVA_BAIXA,
    );
  }

  private clicavel(ponto: Vetor): boolean {
    const { camera, naTela, partida } = this.amb;
    return naTela.objetoEm(ponto) !== undefined || naTela.noCarro(ponto)
      || contem(areaPiso(partida.garagem), camera.paraMundo(ponto));
  }

  private tocar(naTela: Vetor, { fim: instante, comMouse }: Toque): void {
    const ponto = this.amb.camera.paraMundo(naTela);
    if (this.repetir(ponto, instante)) return;
    const objeto = this.amb.naTela.objetoEm(naTela);
    if (!objeto && this.amb.naTela.noCarro(naTela)) return this.selecionarCarro();
    this.escolher(() => {
      if (objeto) this.modo.escolherObjeto(objeto.id);
      else this.modo.escolherPonto(ponto);
    });
    const { estado } = this.modo;
    const limites = comMouse ? DUPLO.mouse : DUPLO.toque;
    this.ultimo = objeto || estado.tipo !== 'destino' ? null : { estado, ponto, instante, limites };
  }

  /**
   * O segundo toque no mesmo lugar do chão já leva até lá, e os seguintes não
   * fazem nada. Diz se o toque era um desses.
   */
  private repetir(ponto: Vetor, instante: number): boolean {
    const { ultimo, modo } = this;
    if (!ultimo || ultimo.estado !== modo.estado || instante - ultimo.instante > ultimo.limites.tempo) return false;
    const distancia = Math.hypot(ponto.x - ultimo.ponto.x, ponto.y - ultimo.ponto.y) / this.amb.naTela.px;
    if (distancia > ultimo.limites.distancia) return false;
    if (modo.estado.tipo === 'destino') this.andar();
    this.ultimo = { ...ultimo, estado: modo.estado, instante };
    return true;
  }

  private escolher(acao: () => void): void {
    if (this.emComandoManual()) return;
    const antes = this.modo.estado;
    const botao = this.botaoDoAlvo();
    acao();
    const { estado } = this.modo;
    if (estado === antes) return;
    if (estado.tipo === 'carro') this.amb.hud.mostrarCarro();
    else if (estado.tipo === 'destino' && estado.objeto) this.mostrarComputador(estado.objeto, this.situacaoAgora());
    else if (estado.tipo === 'destino') this.amb.hud.mostrarDestino(estado);
    else if (antes.tipo !== 'livre') this.amb.hud.mostrarFim(botao, 'cancelou');
  }

  private andar(): void {
    this.modo.andar();
    const { estado } = this.modo;
    if (estado.tipo === 'andando') this.partir();
    else if (estado.tipo === 'destino') this.mostrarSemCaminho(estado);
  }

  private partir(): void {
    this.amb.aoPartir(this.contornado?.id ?? null);
    this.amb.hud.mostrarAndando();
  }

  private mostrarSemCaminho(estado: Extract<EstadoAndar, { tipo: 'destino' }>): void {
    if (estado.objeto) this.mostrarComputador(estado.objeto, 'sem-caminho');
    else this.amb.hud.mostrarDestino(estado);
  }

  private mostrarComputador(computador: Objeto, situacao: SituacaoDoComputador): void {
    this.situacao = situacao;
    this.amb.hud.mostrarComputador(computador, situacao);
  }

  /** O trabalho pode acabar com as opções abertas, e aí "Continuar trabalho" não serve mais. */
  private atualizarComputador(computador: Objeto): void {
    const situacao = this.situacaoAgora();
    if (this.situacao === 'sem-caminho' || situacao === this.situacao) return;
    protegerTudo();
    this.mostrarComputador(computador, situacao);
  }

  private situacaoAgora(): SituacaoDoComputador {
    const atual = andamento(this.amb.partida);
    if (!atual) return 'sem-trabalho';
    return atual.trabalhando ? 'trabalhando' : 'em-pausa';
  }

  private botaoDoAlvo(): HTMLElement | null {
    const { botoes } = this.amb;
    if (this.modo.estado.tipo === 'carro') return botoes.carro;
    return this.contornado && botoes.botao(this.contornado.id);
  }

  private desistir(): void {
    this.encerrar(this.modo.estado.tipo === 'andando' ? 'parou' : 'cancelou');
  }

  private encerrar(fim: Fim): void {
    if (this.modo.estado.tipo === 'livre') return;
    const botao = this.botaoDoAlvo();
    this.modo.encerrar();
    this.amb.hud.mostrarFim(botao, fim);
  }

  private emComandoManual(): boolean {
    const { x, y } = this.amb.comando();
    return x !== 0 || y !== 0;
  }

  private tecla(e: KeyboardEvent): void {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || emCampoDeTexto(e)) return;
    // Na hora, porque uma tecla rápida pode ser solta antes do próximo quadro.
    if (EIXOS[e.code]) {
      this.interromper();
      this.amb.aoPartir(null);
    }
    // Quando Esc fecha o painel de controles, a HUD o marca como já usado.
    else if (e.key !== 'Escape' || e.defaultPrevented) return;
    else if (this.modo.estado.tipo === 'livre') this.amb.aoLevantar();
    else this.desistir();
  }
}
