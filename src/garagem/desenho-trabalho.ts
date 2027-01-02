import type Phaser from 'phaser';
import type { Objeto } from '../regras/construcao';
import { GestosTrabalho } from './gestos-trabalho';
import type { Moveis } from './moveis';
import type { Personagem } from './personagem';

/** Medidas de src/assets/tela-monitor.png e o lugar dela no quadro do kit. */
export const QUADRO_TELA = { largura: 26, altura: 15 };
const LUGAR_DA_TELA = { x: 51, y: 61 };

/** O personagem sentado ao computador. Enquanto dura, toma o lugar dos desenhos do kit e dele em pé. */
export class DesenhoTrabalho {
  private gestos: GestosTrabalho | null = null;
  private computador: Objeto | null = null;
  private readonly tela: Phaser.GameObjects.Image;
  private readonly semAnimacao = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(cena: Phaser.Scene, private readonly moveis: Moveis, private readonly personagem: Personagem) {
    this.tela = cena.add.image(0, 0, 'tela-monitor').setOrigin(0).setVisible(false);
  }

  /** Chamar a cada quadro. `computador` é onde ele trabalha; `jaSaiu` dispensa o gesto de levantar. */
  atualizar(ms: number, computador: Objeto | null, jaSaiu: boolean): void {
    if (computador && this.computador?.id !== computador.id) {
      this.terminar();
      this.computador = computador;
      this.gestos = new GestosTrabalho(() => this.semAnimacao.matches);
    }
    if (!this.gestos || !this.computador) return;
    if (computador) this.gestos.sentar();
    else this.gestos.levantar();
    this.gestos.avancar(ms);
    if (!computador && (jaSaiu || this.gestos.terminou)) return this.terminar();
    this.personagem.esconder(true);
    const canto = this.moveis.trabalhando(this.computador, this.gestos.coluna);
    const { tela } = this.gestos;
    this.tela.setVisible(tela !== null && this.computador.rotacao === 'sul');
    if (tela !== null) {
      this.tela
        .setFrame(tela)
        .setPosition(canto.x + LUGAR_DA_TELA.x, canto.y + LUGAR_DA_TELA.y)
        .setDepth(canto.profundidade + 0.01);
    }
  }

  private terminar(): void {
    if (this.computador) this.moveis.trabalhando(this.computador, null);
    this.computador = null;
    this.gestos = null;
    this.tela.setVisible(false);
    this.personagem.esconder(false);
  }
}
