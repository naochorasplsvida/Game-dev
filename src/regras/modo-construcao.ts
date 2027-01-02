import {
  bloqueadosPor, girar, posicaoLivre, sugerirLugar, tamanhoDe, validarPosicao,
  type Objeto, type Validade,
} from './construcao';
import { limitar } from './geometria';
import { concluirCompra, desistirDaCompra } from './loja';
import type { Partida } from './partida';
import { pararDeTrabalhar } from './trabalhos';

export type EstadoConstrucao =
  | { tipo: 'normal' }
  | { tipo: 'construcao' }
  | { tipo: 'selecionado'; objeto: Objeto }
  | {
      tipo: 'movendo';
      /** O original, que só muda ao confirmar. Nulo se for uma compra, que ainda não está na partida. */
      objeto: Objeto | null;
      previa: Objeto;
      validade: Validade;
      /** Outros móveis cuja frente ficaria sem acesso. */
      bloqueados: readonly Objeto[];
      /** A compra não cabe em nenhum lugar da garagem, em nenhuma rotação. */
      semLugar: boolean;
    };

/**
 * Estados do modo de construção. Só `confirmar` altera a partida, e também
 * `voltar` e `alternar` quando desistem de uma compra. Abrir o modo para o trabalho.
 */
export class ModoConstrucao {
  estado: EstadoConstrucao = { tipo: 'normal' };

  /** Para onde ir depois de pôr no lugar uma compra ou desistir dela: onde o jogador estava. */
  private depoisDaCompra: EstadoConstrucao = { tipo: 'normal' };

  constructor(private readonly partida: Partida) {}

  get ativo(): boolean {
    return this.estado.tipo !== 'normal';
  }

  /** Sair no meio de um movimento o desfaz. Se for uma compra, desiste dela. */
  alternar(): void {
    if (this.estado.tipo === 'movendo' && !this.estado.objeto) desistirDaCompra(this.partida);
    if (!this.ativo) pararDeTrabalhar(this.partida);
    this.estado = this.ativo ? { tipo: 'normal' } : { tipo: 'construcao' };
  }

  selecionar(id: number): void {
    if (this.estado.tipo !== 'construcao' && this.estado.tipo !== 'selecionado') return;
    const objeto = this.partida.objetos.find((o) => o.id === id);
    if (objeto) this.estado = { tipo: 'selecionado', objeto };
  }

  /**
   * Volta um nível: do movimento para a seleção, dela para o modo, dele para o
   * jogo. Com uma compra, desiste dela.
   */
  voltar(): void {
    const { estado } = this;
    if (estado.tipo === 'movendo') {
      if (estado.objeto) this.estado = { tipo: 'selecionado', objeto: estado.objeto };
      else {
        desistirDaCompra(this.partida);
        this.estado = this.depoisDaCompra;
      }
    } else if (estado.tipo === 'selecionado') this.estado = { tipo: 'construcao' };
    else this.estado = { tipo: 'normal' };
  }

  comecarAMover(): void {
    if (this.estado.tipo !== 'selecionado') return;
    const { objeto } = this.estado;
    this.estado = { tipo: 'movendo', objeto, ...this.avaliar(objeto), semLugar: false };
  }

  /** Começa a escolher o lugar do produto que acabou de ser comprado. */
  colocarCompra(): void {
    const { compraPendente, objetos, personagem, garagem } = this.partida;
    if (!compraPendente || this.estado.tipo === 'movendo') return;
    pararDeTrabalhar(this.partida);
    const id = Math.max(0, ...objetos.map((o) => o.id)) + 1;
    const { objeto: previa, temLugar } = sugerirLugar({ id, tipo: compraPendente.tipo }, personagem, objetos, garagem);
    this.depoisDaCompra = { tipo: this.ativo ? 'construcao' : 'normal' };
    this.estado = { tipo: 'movendo', objeto: null, ...this.avaliar(previa), semLugar: !temLugar };
  }

  /** Diz se o objeto mudou de célula. */
  levarPara(coluna: number, linha: number): boolean {
    if (this.estado.tipo !== 'movendo') return false;
    return this.mudarPrevia({ ...this.estado.previa, coluna, linha });
  }

  girar(): void {
    if (this.estado.tipo !== 'movendo') return;
    this.mudarPrevia(girar(this.estado.previa, this.partida.garagem));
  }

  /** Grava a posição se ela for válida e afasta o personagem que estiver embaixo. */
  confirmar(): boolean {
    if (this.estado.tipo !== 'movendo' || this.estado.validade !== 'valido') return false;
    const { objeto, previa } = this.estado;
    const { partida } = this;
    if (objeto) {
      this.estado = { tipo: 'construcao' };
      if (mesmoLugar(objeto, previa)) return true;
      partida.objetos = partida.objetos.map((o) => (o.id === previa.id ? previa : o));
    } else {
      if (!concluirCompra(partida, previa)) return false;
      this.estado = this.depoisDaCompra;
    }
    Object.assign(
      partida.personagem,
      posicaoLivre(partida.personagem, previa, partida.objetos, partida.garagem),
    );
    return true;
  }

  private mudarPrevia(nova: Objeto): boolean {
    if (this.estado.tipo !== 'movendo') return false;
    const { colunas, linhas } = tamanhoDe(nova);
    const { garagem } = this.partida;
    // Pode passar da parede, mas mantém uma coluna e uma linha sobre o piso.
    const previa = {
      ...nova,
      coluna: limitar(nova.coluna, 1 - colunas, garagem.colunas - 1),
      linha: limitar(nova.linha, 1 - linhas, garagem.linhas - 1),
    };
    if (mesmoLugar(previa, this.estado.previa)) return false;
    this.estado = { ...this.estado, ...this.avaliar(previa) };
    return true;
  }

  private avaliar(previa: Objeto): { previa: Objeto; validade: Validade; bloqueados: readonly Objeto[] } {
    const { objetos, garagem } = this.partida;
    const validade = validarPosicao(previa, objetos, garagem);
    const bloqueados = validade === 'bloqueia-outro' ? bloqueadosPor(previa, objetos, garagem) : [];
    return { previa, validade, bloqueados };
  }
}

const mesmoLugar = (a: Objeto, b: Objeto): boolean =>
  a.coluna === b.coluna && a.linha === b.linha && a.rotacao === b.rotacao;
