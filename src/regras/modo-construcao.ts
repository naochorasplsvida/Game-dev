import {
  girar, posicaoLivre, tamanhoDe, validarPosicao, type Objeto, type Validade,
} from './construcao';
import { limitar } from './geometria';
import type { Partida } from './partida';

export type EstadoConstrucao =
  | { tipo: 'normal' }
  | { tipo: 'construcao' }
  | { tipo: 'selecionado'; objeto: Objeto }
  /** `objeto` é o original, que só muda ao confirmar. */
  | { tipo: 'movendo'; objeto: Objeto; previa: Objeto; validade: Validade };

/** Estados do modo de construção. Só `confirmar` altera a partida. */
export class ModoConstrucao {
  estado: EstadoConstrucao = { tipo: 'normal' };

  constructor(private readonly partida: Partida) {}

  get ativo(): boolean {
    return this.estado.tipo !== 'normal';
  }

  /** Sair no meio de um movimento o desfaz. */
  alternar(): void {
    this.estado = this.ativo ? { tipo: 'normal' } : { tipo: 'construcao' };
  }

  selecionar(id: number): void {
    if (this.estado.tipo !== 'construcao' && this.estado.tipo !== 'selecionado') return;
    const objeto = this.partida.objetos.find((o) => o.id === id);
    if (objeto) this.estado = { tipo: 'selecionado', objeto };
  }

  /** Volta um nível: do movimento para a seleção, dela para o modo, dele para o jogo. */
  voltar(): void {
    const { estado } = this;
    if (estado.tipo === 'movendo') this.estado = { tipo: 'selecionado', objeto: estado.objeto };
    else if (estado.tipo === 'selecionado') this.estado = { tipo: 'construcao' };
    else this.estado = { tipo: 'normal' };
  }

  comecarAMover(): void {
    if (this.estado.tipo !== 'selecionado') return;
    const { objeto } = this.estado;
    this.estado = { tipo: 'movendo', objeto, previa: objeto, validade: this.validar(objeto) };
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
    this.estado = { tipo: 'construcao' };
    if (mesmoLugar(objeto, previa)) return true;
    partida.objetos = partida.objetos.map((o) => (o.id === previa.id ? previa : o));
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
    this.estado = { ...this.estado, previa, validade: this.validar(previa) };
    return true;
  }

  private validar(objeto: Objeto): Validade {
    return validarPosicao(objeto, this.partida.objetos, this.partida.garagem);
  }
}

const mesmoLugar = (a: Objeto, b: Objeto): boolean =>
  a.coluna === b.coluna && a.linha === b.linha && a.rotacao === b.rotacao;
