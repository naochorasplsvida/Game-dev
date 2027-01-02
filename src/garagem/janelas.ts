import { emCampoDeTexto } from '../entrada/teclado';
import type { Janela } from '../hud/janela';
import { deveIgnorar, protegerTudo } from '../hud/pecas';

/** Uma janela que cobre a garagem, como a loja. */
export interface JanelaGrande {
  readonly aberta: boolean;
  readonly janela: Janela;
  /** `code` da tecla que abre e fecha, ou nulo se agora nenhuma faz isso. */
  readonly atalho: string | null;
  abrir(): void;
  fechar(): void;
  /** Esc: volta um nível. */
  voltar(): void;
  /** Enter dentro de um campo de texto. */
  continuar?(): void;
}

export interface Ambiente {
  podeAbrir: () => boolean;
  /** Uma janela vai abrir: o que o jogador fazia na garagem acaba aqui. */
  aoAbrir: () => void;
}

/**
 * O único bloqueio da garagem. Com uma janela aberta, nenhuma tecla chega a ela:
 * todas param em `tecla`, antes dos outros ouvintes da página. Os toques param na
 * própria janela, e o relógio, na cena.
 */
export class Janelas {
  private readonly ouvintes = new AbortController();

  constructor(private readonly todas: readonly JanelaGrande[], private readonly amb: Ambiente) {
    window.addEventListener('keydown', (e) => this.tecla(e), { capture: true, signal: this.ouvintes.signal });
  }

  destruir(): void {
    this.ouvintes.abort();
  }

  get aberta(): JanelaGrande | undefined {
    return this.todas.find((j) => j.aberta);
  }

  /** A pedido do jogador. Não faz nada se ele estiver em outra janela ou movendo um móvel. */
  abrir(janela: JanelaGrande, abrir?: () => void): void {
    if (this.aberta || !this.amb.podeAbrir()) return;
    this.impor(janela, abrir);
  }

  /** Fecha o que estiver aberto e abre esta, ou a tela dela que `abrir` mostrar. */
  impor(janela: JanelaGrande, abrir = () => janela.abrir()): void {
    this.aberta?.fechar();
    this.amb.aoAbrir();
    protegerTudo();
    abrir();
  }

  private tecla(e: KeyboardEvent): void {
    const emCampo = emCampoDeTexto(e);
    const simples = !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
    const { aberta } = this;
    if (!aberta) {
      const pedida = simples && !emCampo && this.todas.find((j) => j.atalho === e.code);
      if (pedida) this.abrir(pedida);
      return;
    }
    e.stopImmediatePropagation();
    if (e.key === 'Tab') aberta.janela.prenderFoco(e);
    else if (e.key === 'Enter' && (e.repeat || deveIgnorar(e.timeStamp))) e.preventDefault();
    else if (!simples) return;
    else if (e.key === 'Enter' && emCampo) aberta.continuar?.();
    else if (e.key === 'Escape') aberta.voltar();
    else if (e.code === aberta.atalho && !emCampo) aberta.fechar();
  }
}
