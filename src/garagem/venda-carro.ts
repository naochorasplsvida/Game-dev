import type { HudVenda } from '../hud/hud-venda';
import { protegerTudo } from '../hud/pecas';
import { venderCarro } from '../regras/carro';
import type { Partida } from '../regras/partida';
import type { JanelaGrande } from './janelas';

export interface Ambiente {
  partida: Partida;
  hud: HudVenda;
  aoVender: () => void;
  aoFicar: () => void;
}

/** Pergunta se o jogador quer mesmo vender o carro. */
export class VendaCarro implements JanelaGrande {
  readonly atalho = null;

  constructor(private readonly amb: Ambiente) {
    amb.hud.ligar({ ficar: () => this.fechar(), vender: () => this.vender() });
  }

  get janela() {
    return this.amb.hud.janela;
  }

  get aberta(): boolean {
    return this.janela.aberta;
  }

  abrir(): void {
    this.amb.hud.mostrar(this.amb.partida);
  }

  fechar(): void {
    this.esconder();
    this.amb.aoFicar();
  }

  voltar(): void {
    this.fechar();
  }

  private vender(): void {
    this.esconder();
    if (venderCarro(this.amb.partida) === null) this.amb.aoVender();
  }

  private esconder(): void {
    protegerTudo();
    this.amb.hud.esconder();
  }
}
