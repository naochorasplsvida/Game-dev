import type Phaser from 'phaser';
import type { BotoesMoveis } from '../hud/botoes-moveis';
import type { HudExpediente } from '../hud/hud-expediente';
import { protegerTudo } from '../hud/pecas';
import { direcaoDeUso, type Objeto } from '../regras/construcao';
import type { Retangulo } from '../regras/geometria';
import type { Partida } from '../regras/partida';
import { andamento, pararDeTrabalhar, trabalhar } from '../regras/trabalhos';
import { DesenhoTrabalho } from './desenho-trabalho';
import type { Moveis } from './moveis';
import type { NaTela } from './na-tela';
import type { Personagem } from './personagem';

export interface Ambiente {
  cena: Phaser.Scene;
  partida: Partida;
  moveis: Moveis;
  naTela: NaTela;
  personagem: Personagem;
  hud: HudExpediente;
  botoes: BotoesMoveis;
}

/** Sentar, trabalhar e levantar. Quem diz se há alguém trabalhando é a partida; aqui só se mostra. */
export class Expediente {
  private readonly desenho: DesenhoTrabalho;
  /** O computador em que a tela mostra o personagem sentado. */
  private sentado: Objeto | null = null;
  /** O último usado, ou para onde ele ia. */
  private ultimo: number | null = null;
  private areaDoProgresso: Retangulo | null = null;

  constructor(private readonly amb: Ambiente) {
    this.desenho = new DesenhoTrabalho(amb.cena, amb.moveis, amb.personagem);
    amb.hud.ligar(() => this.levantar(true));
  }

  /** O personagem saiu andando. O progresso já aparece no computador para onde ele vai. */
  partir(computador: number | null): void {
    this.levantar();
    if (computador !== null) this.ultimo = computador;
  }

  /** O personagem chegou ao computador. Sem trabalho aceito, só fica ali. */
  sentar(computador: number): void {
    if (trabalhar(this.amb.partida, computador) === null) this.conferir();
  }

  /** `peloBotao` leva o foco ao computador; nos outros casos, o jogador já foi fazer outra coisa. */
  levantar(peloBotao = false): void {
    if (pararDeTrabalhar(this.amb.partida)) this.conferir(peloBotao);
  }

  /** Chamar a cada quadro, depois de o tempo passar. Com `ms` zero, o desenho fica parado. */
  atualizar(ms: number, jaSaiu: boolean): void {
    this.conferir();
    this.amb.hud.mostrar(andamento(this.amb.partida));
    this.desenho.atualizar(ms, this.sentado, jaSaiu);
  }

  /** Chamar a cada quadro, com a câmera já no lugar. */
  desenhar(): void {
    const { partida, naTela, moveis, hud } = this.amb;
    const computador = partida.trabalhos.atual ? this.computadorDoTrabalho() : null;
    this.areaDoProgresso = hud.posicionar(
      computador && naTela.areaCss(moveis.areaComAlguem(computador)), naTela.telaCss(),
    );
  }

  /** Onde está o progresso acima deste computador, em pixels CSS. */
  progressoDe(computador: number): Retangulo | null {
    return this.computadorDoTrabalho()?.id === computador ? this.areaDoProgresso : null;
  }

  private computadorDoTrabalho(): Objeto | null {
    const computadores = this.amb.partida.objetos.filter((o) => o.tipo === 'kit-basico');
    return this.sentado ?? computadores.find((o) => o.id === this.ultimo) ?? computadores[0] ?? null;
  }

  /** O trabalho também para sem ele pedir: na entrega, no prazo, na falência e ao construir. */
  private conferir(peloBotao = false): void {
    const { partida, hud, botoes, personagem } = this.amb;
    const { atual } = partida.trabalhos;
    const id = atual?.trabalhando?.computador ?? null;
    const antes = this.sentado;
    if (id === (antes?.id ?? null)) return;
    this.sentado = partida.objetos.find((o) => o.id === id) ?? null;
    protegerTudo();
    if (this.sentado) {
      this.ultimo = id;
      hud.mostrar(andamento(partida)); // antes do foco, que não entra em um painel escondido
      hud.sentou();
    } else if (antes) {
      personagem.orientacao.atual = direcaoDeUso(antes);
      hud.levantou(peloBotao ? botoes.botao(antes.id) : null, atual !== null);
    }
  }
}
