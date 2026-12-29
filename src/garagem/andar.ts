import type Phaser from 'phaser';
import type { ControleCamera, Gestos } from '../entrada/controle-camera';
import { EIXOS, emCampoDeTexto } from '../entrada/teclado';
import type { Fim, HudAndar } from '../hud/hud-andar';
import type { HudContextual } from '../hud/hud-contextual';
import { contem, direcaoDeUso, type Objeto } from '../regras/construcao';
import type { Reserva } from '../regras/espaco-tela';
import { areaPiso } from '../regras/garagem';
import { unir, type Retangulo, type Vetor } from '../regras/geometria';
import { ModoAndar } from '../regras/modo-andar';
import type { Partida } from '../regras/partida';
import { MarcaDestino } from './marca-destino';
import type { Moveis } from './moveis';
import type { NaTela } from './na-tela';
import { areaDoPersonagem, type Personagem } from './personagem';

/** Área livre da HUD em tela baixa, sem o direcional e os controles de câmera. */
const RESERVA_BAIXA: Reserva = { esquerda: 158, topo: 66, direita: 66, base: 12 };

export interface Ambiente {
  cena: Phaser.Scene;
  partida: Partida;
  personagem: Personagem;
  camera: ControleCamera;
  moveis: Moveis;
  naTela: NaTela;
  hud: HudAndar;
  contextual: HudContextual;
  /** Direção pedida pelas teclas ou pelo direcional. */
  comando: () => Vetor;
}

/** Liga gestos, teclas, HUD e desenho às regras de "Andar até". */
export class Andar {
  readonly modo: ModoAndar;
  /** Só valem fora do modo de construção. */
  readonly gestos: Gestos = {
    aoTocar: (ponto) => this.tocar(ponto),
    aoCancelar: () => this.desistir(),
    clicavel: (ponto) => this.clicavel(ponto),
  };
  private readonly marca: MarcaDestino;
  private readonly ouvintes = new AbortController();

  constructor(private readonly amb: Ambiente) {
    this.modo = new ModoAndar(amb.partida);
    this.marca = new MarcaDestino(amb.cena);
    amb.hud.ligar({
      andar: () => this.andar(),
      encerrar: () => this.desistir(),
    });
    window.addEventListener('keydown', (e) => this.tecla(e), { signal: this.ouvintes.signal });
  }

  destruir(): void {
    this.ouvintes.abort();
  }

  /** Móvel escolhido com o teclado. */
  selecionar(id: number): void {
    this.escolher(() => this.modo.escolherObjeto(id));
    const { estado } = this.modo;
    if (estado.tipo === 'destino' && estado.objeto) this.amb.naTela.trazer(estado.objeto);
  }

  /** O jogador fez outra coisa: assumiu o controle ou entrou na construção. */
  interromper(): void {
    this.encerrar('comando manual');
  }

  /** O móvel que deve aparecer contornado. */
  get contornado(): Objeto | null {
    return this.modo.estado.tipo === 'livre' ? null : this.modo.estado.objeto;
  }

  /** Move o personagem se ele estiver andando sozinho, e diz se moveu. */
  atualizar(dt: number, obstaculos: readonly Retangulo[]): boolean {
    if (this.emComandoManual()) this.interromper();
    const { hud, personagem } = this.amb;
    const alvo = this.contornado;
    const passo = this.modo.avancar(personagem.posicao, dt, obstaculos);
    if (!passo) return false;
    personagem.ir(passo.posicao, passo.sentido, dt);
    if (passo.situacao === 'chegou') {
      if (alvo) personagem.orientacao.atual = direcaoDeUso(alvo);
      hud.mostrarFim(alvo, 'chegou');
    } else if (this.modo.estado.tipo === 'destino') {
      hud.mostrarDestino(this.modo.estado);
    }
    return true;
  }

  /** Chamar a cada quadro, com a câmera já no lugar. */
  desenhar(dt: number): void {
    const { estado } = this.modo;
    const { contextual, moveis, naTela } = this.amb;
    const { px } = naTela;
    const comMarca = estado.tipo === 'andando' || (estado.tipo === 'destino' && estado.haCaminho);
    this.marca.desenhar(comMarca ? estado.ponto : null, px, dt);
    if (estado.tipo !== 'destino') return;
    const marca = MarcaDestino.area(estado.ponto, px);
    const alvo = estado.objeto ? unir(moveis.area(estado.objeto), marca) : marca;
    contextual.posicionar(
      naTela.areaCss(alvo),
      naTela.areaCss(areaDoPersonagem(this.amb.personagem.posicao)),
      naTela.telaCss(),
      RESERVA_BAIXA,
    );
  }

  private clicavel(ponto: Vetor): boolean {
    const { camera, naTela, partida } = this.amb;
    return Boolean(naTela.objetoEm(ponto)) || contem(areaPiso(partida.garagem), camera.paraMundo(ponto));
  }

  private tocar(ponto: Vetor): void {
    const objeto = this.amb.naTela.objetoEm(ponto);
    this.escolher(() => {
      if (objeto) this.modo.escolherObjeto(objeto.id);
      else this.modo.escolherPonto(this.amb.camera.paraMundo(ponto));
    });
  }

  private escolher(acao: () => void): void {
    if (this.emComandoManual()) return;
    const antes = this.modo.estado;
    acao();
    const { estado } = this.modo;
    if (estado === antes) return;
    if (estado.tipo === 'destino') this.amb.hud.mostrarDestino(estado);
    else if (antes.tipo !== 'livre') this.amb.hud.mostrarFim(antes.objeto, 'cancelou');
  }

  private andar(): void {
    this.modo.andar();
    const { estado } = this.modo;
    if (estado.tipo === 'andando') this.amb.hud.mostrarAndando();
    else if (estado.tipo === 'destino') this.amb.hud.mostrarDestino(estado);
  }

  private desistir(): void {
    this.encerrar(this.modo.estado.tipo === 'andando' ? 'parou' : 'cancelou');
  }

  private encerrar(fim: Fim): void {
    const { estado } = this.modo;
    if (estado.tipo === 'livre') return;
    this.modo.encerrar();
    this.amb.hud.mostrarFim(estado.objeto, fim);
  }

  private emComandoManual(): boolean {
    const { x, y } = this.amb.comando();
    return x !== 0 || y !== 0;
  }

  private tecla(e: KeyboardEvent): void {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || emCampoDeTexto(e)) return;
    // Na hora, porque uma tecla rápida pode ser solta antes do próximo quadro.
    if (EIXOS[e.code]) this.interromper();
    // Quando Esc fecha o painel de controles, a HUD o marca como já usado.
    else if (e.key === 'Escape' && !e.defaultPrevented) this.desistir();
  }
}
