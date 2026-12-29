import { Caminhada, type Passo } from './caminhada';
import { analisarPiso, contem, pontoDeUso, type Objeto, type Piso } from './construcao';
import { CELULA, areaPiso } from './garagem';
import type { Retangulo, Vetor } from './geometria';
import type { Partida } from './partida';
import { encontrarRota, pontoAlcancavel } from './rota';

/** O que o jogador escolheu. Sem objeto, é um ponto do piso. */
interface Escolha {
  objeto: Objeto | null;
  /** Onde os pés vão parar. Sem caminho, o lugar que o jogador pediu. */
  ponto: Vetor;
}

export type EstadoAndar =
  | { tipo: 'livre' }
  | ({ tipo: 'destino'; haCaminho: boolean } & Escolha)
  | ({ tipo: 'andando' } & Escolha);

/** Estados de "Andar até". Não fazem parte da partida, que só guarda onde o personagem está. */
export class ModoAndar {
  estado: EstadoAndar = { tipo: 'livre' };
  private caminhada: Caminhada | null = null;
  private refez = false;

  constructor(private readonly partida: Partida) {}

  /** Toque no piso, na parede ou fora da garagem. */
  escolherPonto(toque: Vetor): void {
    const ponto = pontoAlcancavel(this.piso(), this.partida.personagem, toque);
    if (ponto && Math.hypot(ponto.x - toque.x, ponto.y - toque.y) <= CELULA) {
      this.escolher({ objeto: null, ponto }, true);
    } else if (contem(areaPiso(this.partida.garagem), toque)) {
      this.escolher({ objeto: null, ponto: toque }, false);
    } else if (this.estado.tipo === 'destino') {
      this.encerrar();
    }
  }

  escolherObjeto(id: number): void {
    if (this.estado.tipo !== 'livre' && this.estado.objeto?.id === id) return;
    const objeto = this.partida.objetos.find((o) => o.id === id);
    if (!objeto) return;
    const ponto = pontoDeUso(objeto);
    this.escolher({ objeto, ponto }, encontrarRota(this.piso(), this.partida.personagem, ponto) !== null);
  }

  andar(): void {
    if (this.estado.tipo !== 'destino' || !this.estado.haCaminho) return;
    const { objeto, ponto } = this.estado;
    this.refez = false;
    if (this.tracar(this.partida.personagem, ponto)) this.estado = { tipo: 'andando', objeto, ponto };
    else this.escolher({ objeto, ponto }, false);
  }

  /** Cancela a escolha ou para o personagem onde ele estiver. */
  encerrar(): void {
    if (this.estado.tipo === 'livre') return;
    this.estado = { tipo: 'livre' };
    this.caminhada = null;
  }

  /** Um quadro da caminhada. Nulo se o personagem não estiver andando sozinho. */
  avancar(posicao: Vetor, dt: number, obstaculos: readonly Retangulo[]): Passo | null {
    if (this.estado.tipo !== 'andando' || !this.caminhada) return null;
    const { objeto, ponto } = this.estado;
    const passo = this.caminhada.avancar(posicao, dt, obstaculos);
    if (passo.situacao === 'chegou') {
      this.encerrar();
    } else if (passo.situacao === 'preso') {
      const refeita = !this.refez && this.tracar(passo.posicao, ponto);
      this.refez = true;
      if (refeita) return { ...passo, situacao: 'andando' };
      this.escolher({ objeto, ponto }, false);
    }
    return passo;
  }

  private escolher(escolha: Escolha, haCaminho: boolean): void {
    this.caminhada = null;
    this.estado = { tipo: 'destino', haCaminho, ...escolha };
  }

  private tracar(de: Vetor, ate: Vetor): boolean {
    const rota = encontrarRota(this.piso(), de, ate);
    this.caminhada = rota && new Caminhada(de, rota);
    return rota !== null;
  }

  private piso(): Piso {
    return analisarPiso(this.partida.garagem, this.partida.objetos);
  }
}
