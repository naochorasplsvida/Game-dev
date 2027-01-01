import type { HudLoja } from '../hud/hud-loja';
import { protegerTudo } from '../hud/pecas';
import { ModoLoja } from '../regras/modo-loja';
import type { Partida } from '../regras/partida';
import type { JanelaGrande } from './janelas';

export interface Ambiente {
  partida: Partida;
  hud: HudLoja;
  /** O produto foi pago e a loja já fechou. */
  aoComprar: () => void;
}

/** Liga a HUD às regras da loja. */
export class Loja implements JanelaGrande {
  readonly modo: ModoLoja;
  readonly atalho = 'KeyL';

  constructor(private readonly amb: Ambiente) {
    this.modo = new ModoLoja(amb.partida);
    amb.hud.ligar({
      fechar: () => this.fechar(),
      voltar: () => this.voltar(),
      escolher: (tipo) => this.mudar(() => this.modo.escolher(tipo)),
      pedir: () => this.pedir(),
      confirmar: () => this.confirmar(),
    });
    amb.hud.mostrar(this.modo.estado, this.modo.estado, amb.partida);
  }

  get janela() {
    return this.amb.hud.janela;
  }

  get aberta(): boolean {
    return this.modo.aberta;
  }

  abrir(): void {
    this.mudar(() => this.modo.abrir());
  }

  fechar(): void {
    this.mudar(() => this.modo.fechar());
  }

  voltar(): void {
    this.mudar(() => this.modo.voltar());
  }

  private pedir(): void {
    let pediu = false;
    this.mudar(() => (pediu = this.modo.pedir()));
    if (!pediu) this.amb.hud.recusar();
  }

  private confirmar(): void {
    let comprou = false;
    this.mudar(() => (comprou = this.modo.confirmar()));
    if (comprou) this.amb.aoComprar();
    else this.amb.hud.recusar();
  }

  private mudar(acao: () => void): void {
    const antes = this.modo.estado;
    acao();
    const { estado } = this.modo;
    if (estado === antes) return;
    if (estado.tipo !== antes.tipo) protegerTudo();
    this.amb.hud.mostrar(estado, antes, this.amb.partida);
  }
}
