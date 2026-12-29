import { ESTOQUE_INICIAL } from './loja';
import type { Partida } from './partida';

/** Durações em ms de jogo. */
export const SEMANA = 5 * 60 * 1000;
export const CICLO_REPOSICAO = 7 * SEMANA;
/** Maior quadro que conta. Acima disso o aparelho esteve suspenso, e não com o jogo em execução. */
export const QUADRO_MAXIMO = 5000;

export type MotivoPausa = 'loja' | 'construcao';

/** Relógio do jogo. Só anda quando não há nenhum motivo de pausa. */
export class Relogio {
  private readonly motivos = new Set<MotivoPausa>();

  constructor(private readonly partida: Partida) {}

  get pausado(): boolean {
    return this.motivos.size > 0;
  }

  /** Liga ou desliga um motivo. Pode ser repetido a cada quadro. */
  pausar(motivo: MotivoPausa, sim: boolean): void {
    if (sim) this.motivos.add(motivo);
    else this.motivos.delete(motivo);
  }

  /** Chamar a cada quadro, com o tempo real que passou. */
  avancar(ms: number): void {
    if (!this.pausado) passarTempo(this.partida, Math.min(ms, QUADRO_MAXIMO));
  }
}

/** Minutos de jogo até a reposição do estoque, arredondados para cima. */
export const minutosParaRepor = ({ proximaReposicao }: Partida): number =>
  Math.ceil(proximaReposicao / 60_000);

/** Tudo o que muda com o tempo. Aceita vários ciclos vencidos de uma vez. */
export function passarTempo(partida: Partida, ms: number): void {
  if (!(ms > 0)) return;
  const falta = partida.proximaReposicao - ms;
  if (falta > 0) {
    partida.proximaReposicao = falta;
    return;
  }
  partida.estoque = { ...ESTOQUE_INICIAL };
  partida.proximaReposicao = CICLO_REPOSICAO - (-falta % CICLO_REPOSICAO);
}
