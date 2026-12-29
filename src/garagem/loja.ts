import { emCampoDeTexto } from '../entrada/teclado';
import type { HudLoja } from '../hud/hud-loja';
import { deveIgnorar, protegerTudo } from '../hud/pecas';
import { ModoLoja } from '../regras/modo-loja';
import type { Partida } from '../regras/partida';

export interface Ambiente {
  partida: Partida;
  hud: HudLoja;
  podeAbrir: () => boolean;
  /** A loja vai abrir: o que o jogador fazia na garagem acaba aqui. */
  aoAbrir: () => void;
  /** O produto foi pago e a loja já fechou. */
  aoComprar: () => void;
}

/**
 * Liga teclas e HUD às regras da loja. Com ela aberta, nenhuma tecla chega à
 * garagem: todas param em `tecla`, antes dos outros ouvintes da janela. Os
 * toques param na própria tela da loja, e o relógio, na cena.
 */
export class Loja {
  readonly modo: ModoLoja;
  private readonly ouvintes = new AbortController();

  constructor(private readonly amb: Ambiente) {
    this.modo = new ModoLoja(amb.partida);
    amb.hud.ligar({
      abrir: () => this.abrir(),
      fechar: () => this.mudar(() => this.modo.fechar()),
      voltar: () => this.mudar(() => this.modo.voltar()),
      escolher: (tipo) => this.mudar(() => this.modo.escolher(tipo)),
      pedir: () => this.pedir(),
      confirmar: () => this.confirmar(),
    });
    window.addEventListener('keydown', (e) => this.tecla(e), { capture: true, signal: this.ouvintes.signal });
    amb.hud.mostrar(this.modo.estado, this.modo.estado, amb.partida);
  }

  destruir(): void {
    this.ouvintes.abort();
  }

  private abrir(): void {
    if (this.modo.aberta || !this.amb.podeAbrir()) return;
    this.amb.aoAbrir();
    this.mudar(() => this.modo.abrir());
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

  private tecla(e: KeyboardEvent): void {
    const comum = !e.ctrlKey && !e.metaKey && !e.altKey && !emCampoDeTexto(e);
    if (!this.modo.aberta) {
      if (e.code === 'KeyL' && comum && !e.repeat) this.abrir();
      return;
    }
    e.stopImmediatePropagation();
    if (e.key === 'Tab') this.amb.hud.prenderFoco(e);
    else if (e.key === 'Enter' && (e.repeat || deveIgnorar(e.timeStamp))) e.preventDefault();
    else if (e.repeat || !comum) return;
    else if (e.code === 'KeyL') this.mudar(() => this.modo.fechar());
    else if (e.key === 'Escape') this.mudar(() => this.modo.voltar());
  }
}
