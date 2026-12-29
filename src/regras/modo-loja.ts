import type { TipoObjeto } from './construcao';
import { PRODUTOS, comprar, recusaDe } from './loja';
import type { Partida } from './partida';

export const LISTA = Object.keys(PRODUTOS) as TipoObjeto[];

export type EstadoLoja =
  | { tipo: 'fechada' }
  /** Em `confirmando`, falta só o jogador confirmar a compra. */
  | { tipo: 'consultando' | 'confirmando'; produto: TipoObjeto };

/** Estados da loja. Só `confirmar` altera a partida. */
export class ModoLoja {
  estado: EstadoLoja = { tipo: 'fechada' };

  constructor(private readonly partida: Partida) {}

  get aberta(): boolean {
    return this.estado.tipo !== 'fechada';
  }

  abrir(): void {
    if (!this.aberta) this.estado = { tipo: 'consultando', produto: LISTA[0]! };
  }

  fechar(): void {
    this.estado = { tipo: 'fechada' };
  }

  /** Volta um nível: da confirmação para a consulta, dela para a garagem. */
  voltar(): void {
    if (this.estado.tipo === 'confirmando') this.estado = { ...this.estado, tipo: 'consultando' };
    else this.fechar();
  }

  escolher(produto: TipoObjeto): void {
    if (this.aberta) this.estado = { tipo: 'consultando', produto };
  }

  /** Pede a confirmação. Falso se a compra estiver bloqueada. */
  pedir(): boolean {
    if (this.estado.tipo !== 'consultando' || recusaDe(this.partida, this.estado.produto)) return false;
    this.estado = { ...this.estado, tipo: 'confirmando' };
    return true;
  }

  /** Compra e fecha a loja. Se a compra for recusada, volta à consulta. */
  confirmar(): boolean {
    if (this.estado.tipo !== 'confirmando') return false;
    const comprou = comprar(this.partida, this.estado.produto) === null;
    if (comprou) this.fechar();
    else this.voltar();
    return comprou;
  }
}
