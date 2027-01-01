import type { HudDivida } from '../hud/hud-divida';
import { protegerTudo } from '../hud/pecas';
import { maximoParaPagar } from '../regras/divida';
import { ModoDivida, digitar, paraCampo, somar } from '../regras/modo-divida';
import type { Partida } from '../regras/partida';
import type { JanelaGrande } from './janelas';

/** Liga a HUD às regras da janela "Empréstimos e dívidas". */
export class Divida implements JanelaGrande {
  readonly modo: ModoDivida;

  constructor(
    private readonly partida: Partida,
    private readonly hud: HudDivida,
    /** O jogador abriu a janela e viu a situação. */
    private readonly aoVer: () => void,
  ) {
    this.modo = new ModoDivida(partida);
    hud.ligar({
      fechar: () => this.fechar(),
      voltar: () => this.voltar(),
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

  /** Ao escolher o valor, o teclado é do campo. */
  get atalho(): string | null {
    return this.modo.estado.tipo === 'valor' ? null : 'KeyE';
  }

  abrir(): void {
    this.aoVer();
    this.mudar(() => this.modo.abrir());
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
    let pagou = false;
    this.tentar(() => (pagou = this.modo.confirmar() !== null));
    if (pagou) this.hud.dizerPagamento(this.partida, estado.centavos);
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
