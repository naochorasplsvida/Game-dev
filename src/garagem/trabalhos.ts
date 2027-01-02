import type { HudTrabalhos } from '../hud/hud-trabalhos';
import { protegerTudo } from '../hud/pecas';
import { ModoTrabalhos } from '../regras/modo-trabalhos';
import type { Partida } from '../regras/partida';
import type { ContaVencida } from '../regras/trabalhos';
import type { JanelaGrande } from './janelas';

export interface Ambiente {
  partida: Partida;
  hud: HudTrabalhos;
  /** O jogador viu a lista. */
  aoVer: () => void;
  /** Aceitou ou quer continuar, com a janela já fechada. `aceitou` é falso ao continuar. */
  aoTrabalhar: (computador: number | null, aceitou: boolean) => void;
  /** A janela fechou sem ele ir trabalhar. */
  aoFechar: (computador: number | null) => void;
}

/** Liga a HUD às regras da janela "Trabalhos rápidos". */
export class Trabalhos implements JanelaGrande {
  readonly modo: ModoTrabalhos;
  readonly atalho = null;
  /** O computador por onde o jogador abriu a janela, ou nulo se foi por um aviso. */
  private computador: number | null = null;

  constructor(private readonly amb: Ambiente) {
    this.modo = new ModoTrabalhos(amb.partida);
    amb.hud.ligar({
      fechar: () => this.fechar(),
      voltar: () => this.voltar(),
      escolher: (oferta) => this.mudar(() => this.modo.escolher(oferta)),
      verAtual: () => this.mudar(() => this.modo.verAtual()),
      aceitar: () => this.aceitar(),
      continuar: () => this.retomar(),
      verLista: () => this.abrir(),
    });
    amb.hud.mostrar(this.modo.estado, this.modo.estado, amb.partida);
  }

  get janela() {
    return this.amb.hud.janela;
  }

  get aberta(): boolean {
    return this.modo.aberta;
  }

  /** O que abrir em seguida veio deste computador, ou de um aviso. */
  vindoDe(computador: number | null): void {
    this.computador = computador;
  }

  abrir(): void {
    this.mudar(() => this.modo.abrirLista());
    this.amb.aoVer();
  }

  abrirConta(conta: ContaVencida): void {
    this.mudar(() => this.modo.abrirConta(conta));
  }

  fechar(): void {
    this.mudar(() => this.modo.fechar());
    this.amb.aoFechar(this.computador);
  }

  voltar(): void {
    this.mudar(() => this.modo.voltar());
    if (!this.aberta) this.amb.aoFechar(this.computador);
  }

  private aceitar(): void {
    let aceitou = false;
    this.mudar(() => (aceitou = this.modo.aceitar()));
    if (aceitou) this.amb.aoTrabalhar(this.computador, true);
    else this.amb.hud.recusar();
  }

  private retomar(): void {
    this.mudar(() => this.modo.fechar());
    this.amb.aoTrabalhar(this.computador, false);
  }

  private mudar(acao: () => void): void {
    const antes = this.modo.estado;
    acao();
    const { estado } = this.modo;
    if (estado === antes) return;
    protegerTudo();
    this.amb.hud.mostrar(estado, antes, this.amb.partida);
  }
}
