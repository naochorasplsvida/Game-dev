import type { Partida } from './partida';
import { aceitar, recusaDeAceitar, type ContaVencida } from './trabalhos';

export type EstadoTrabalhos =
  | { tipo: 'fechada' }
  | { tipo: 'lista' }
  /** Uma oferta da lista, antes do aceite. */
  | { tipo: 'detalhe'; oferta: number }
  /** O trabalho aceito. */
  | { tipo: 'atual' }
  /** Como se chegou ao pagamento de um prazo vencido. */
  | { tipo: 'conta'; conta: ContaVencida };

/** Estados da janela "Trabalhos rápidos". Só `aceitar` altera a partida. */
export class ModoTrabalhos {
  estado: EstadoTrabalhos = { tipo: 'fechada' };

  constructor(private readonly partida: Partida) {}

  get aberta(): boolean {
    return this.estado.tipo !== 'fechada';
  }

  /** Também leva da conta à lista. */
  abrirLista(): void {
    this.estado = { tipo: 'lista' };
  }

  abrirConta(conta: ContaVencida): void {
    this.estado = { tipo: 'conta', conta };
  }

  fechar(): void {
    this.estado = { tipo: 'fechada' };
  }

  /** Volta um nível: do detalhe e do trabalho atual para a lista, dela e da conta para a garagem. */
  voltar(): void {
    const { tipo } = this.estado;
    if (tipo === 'detalhe' || tipo === 'atual') this.abrirLista();
    else this.fechar();
  }

  escolher(oferta: number): void {
    const existe = this.partida.trabalhos.ofertas.some((o) => o.id === oferta);
    if (this.estado.tipo === 'lista' && existe) this.estado = { tipo: 'detalhe', oferta };
  }

  verAtual(): void {
    if (this.estado.tipo === 'lista' && this.partida.trabalhos.atual) this.estado = { tipo: 'atual' };
  }

  /** Aceita e fecha a janela. Falso se a regra recusar: nada muda. */
  aceitar(): boolean {
    if (this.estado.tipo !== 'detalhe') return false;
    const { oferta } = this.estado;
    if (recusaDeAceitar(this.partida, oferta)) return false;
    aceitar(this.partida, oferta);
    this.fechar();
    return true;
  }
}
