import type { HudDivida } from '../hud/hud-divida';
import { protegerTudo } from '../hud/pecas';
import { maximoParaPagar } from '../regras/divida';
import { ModoDivida, digitar, doVencimento, paraCampo, somar } from '../regras/modo-divida';
import type { Partida } from '../regras/partida';
import type { Acontecimento } from '../regras/relogio';
import type { JanelaGrande } from './janelas';

export interface AmbienteDivida {
  partida: Partida;
  hud: HudDivida;
  /** O jogador viu a situação da dívida, ou decidiu o que fazer com ela. */
  aoVer: () => void;
  /** O vencimento apareceu e espera uma resposta. */
  aoAdiar: () => void;
  /** O automático acabou de ser ligado pelo aviso do vencimento. */
  aoLigarAutomatico: () => void;
  /** O que o pagamento ou a recusa causou nas regras. */
  aoAcontecer: (acontecimentos: readonly Acontecimento[]) => void;
}

/** Liga a HUD às regras da janela "Empréstimos e dívidas", também usada no vencimento. */
export class Divida implements JanelaGrande {
  readonly modo: ModoDivida;

  private readonly partida: Partida;
  private readonly hud: HudDivida;

  constructor(private readonly amb: AmbienteDivida) {
    const { partida, hud } = amb;
    this.partida = partida;
    this.hud = hud;
    this.modo = new ModoDivida(partida);
    hud.ligar({
      dispensar: () => this.mudar(() => this.modo.dispensar()),
      voltar: () => this.voltar(),
      // A janela do vencimento surge sozinha: um toque que já vinha não responde por ela.
      tocarFora: () => {
        if (!doVencimento(this.modo.estado)) this.voltar();
      },
      pagarAgora: () => this.mudar(() => this.modo.pagarAgora()),
      recusarPagar: () => this.mudar(() => this.modo.recusarPagar()),
      aceitarAutomatico: () => this.aceitarAutomatico(),
      irPagar: () => {
        this.tentar(() => this.modo.irPagar());
        if (!doVencimento(this.modo.estado)) amb.aoVer();
      },
      alternarAutomatico: () => this.mudar(() => this.modo.alternarAutomatico()),
      encerrar: () => this.encerrar(),
      pagarParte: () => this.tentar(() => this.modo.pagarParte()),
      quitarTudo: () => this.tentar(() => this.modo.quitarTudo()),
      escrever: (texto) => this.mudar(() => this.modo.escrever(texto)),
      teclar: (tecla) => this.preencher((texto) => digitar(texto, tecla)),
      somar: (centavos) => {
        this.preencher((texto) => somar(partida, texto, centavos));
        hud.dizerValor();
      },
      preencherMaximo: () => {
        this.preencher(() => paraCampo(maximoParaPagar(partida)));
        hud.dizerValor();
      },
      continuar: () => this.continuar(),
      confirmar: () => this.confirmar(),
    });
    hud.mostrar(this.modo.estado, this.modo.estado, partida);
  }

  get janela() {
    return this.hud.janela;
  }

  get aberta(): boolean {
    return this.modo.aberta;
  }

  /** Ao escolher o valor, o teclado é do campo. No vencimento, uma tecla de atalho não responde. */
  get atalho(): string | null {
    const { estado } = this.modo;
    if (estado.tipo === 'valor' || doVencimento(estado)) return null;
    return estado.tipo === 'confirmando' && doVencimento(estado.volta) ? null : 'KeyE';
  }

  abrir(): void {
    this.amb.aoVer();
    this.mudar(() => this.modo.abrir());
  }

  /** Mostra a tela que o vencimento pede. */
  vencer(): void {
    this.amb.aoAdiar(); // vale até o jogador resolver
    this.mudar(() => this.modo.vencer());
  }

  /** O pagamento automático quitou a dívida, com esta janela fechada. */
  mostrarAutomatico(centavos: number, semana: number): void {
    this.amb.aoVer();
    this.mudar(() => this.modo.mostrarAutomatico(centavos, semana));
    this.hud.dizerPagamento(this.partida, centavos);
  }

  fechar(): void {
    this.mudar(() => this.modo.fechar());
  }

  voltar(): void {
    this.mudar(() => this.modo.voltar());
  }

  continuar(): void {
    this.tentar(() => this.modo.continuar());
  }

  private confirmar(): void {
    const { estado } = this.modo;
    if (estado.tipo !== 'confirmando') return;
    let acontecimentos: Acontecimento[] | null = null;
    this.tentar(() => (acontecimentos = this.modo.confirmar()) !== null);
    if (!acontecimentos) return;
    this.amb.aoVer();
    this.hud.dizerPagamento(this.partida, estado.centavos);
    this.amb.aoAcontecer(acontecimentos);
  }

  private aceitarAutomatico(): void {
    const jaLigado = this.partida.divida.automatico;
    this.mudar(() => this.modo.aceitarAutomatico());
    this.amb.aoVer();
    if (!jaLigado) this.amb.aoLigarAutomatico();
  }

  private encerrar(): void {
    let acontecimentos: Acontecimento[] = [];
    this.mudar(() => (acontecimentos = this.modo.encerrar()));
    this.amb.aoAcontecer(acontecimentos);
  }

  private preencher(mudanca: (texto: string) => string): void {
    const { estado } = this.modo;
    if (estado.tipo === 'valor') this.mudar(() => this.modo.escrever(mudanca(estado.texto)));
  }

  /** Faz e, se a regra recusar, mostra o motivo. */
  private tentar(acao: () => boolean): void {
    let fez = false;
    this.mudar(() => (fez = acao()));
    if (!fez && this.aberta) this.hud.recusar();
  }

  private mudar(acao: () => void): void {
    const antes = this.modo.estado;
    acao();
    const { estado } = this.modo;
    if (estado === antes) return;
    if (estado.tipo !== antes.tipo) protegerTudo();
    this.hud.mostrar(estado, antes, this.partida);
  }
}
