import { SEMANA_FALENCIA, SEMANA_MULTA, vencerSemana } from './divida';
import { ESTOQUE_INICIAL, desistirDaCompra } from './loja';
import { restante, type Partida } from './partida';

/** Durações em ms de jogo. */
export const SEMANA = 5 * 60 * 1000;
const SEMANAS_REPOSICAO = 7;
export const CICLO_REPOSICAO = SEMANAS_REPOSICAO * SEMANA;
/** Maior quadro que conta. Acima disso o aparelho esteve suspenso, e não com o jogo em execução. */
export const QUADRO_MAXIMO = 5000;

/** O que as regras contam à interface, na ordem em que aconteceu. Valores em centavos, daquele momento. */
export type Acontecimento =
  | { tipo: 'nova-semana'; semana: number }
  /** Falta uma semana para a multa. `multa` é quanto ela seria hoje. */
  | { tipo: 'aviso-multa'; multa: number; restante: number }
  /** `restante` já inclui a multa. */
  | { tipo: 'multa'; multa: number; restante: number }
  /** Falta uma semana para a falência. */
  | { tipo: 'aviso-falencia'; restante: number }
  | { tipo: 'falencia'; restante: number }
  | { tipo: 'quitacao' };

/** `janela` é qualquer janela grande, como a loja. `segundo-plano` é outra aba ou aplicativo à frente. */
export type MotivoPausa = 'janela' | 'construcao' | 'segundo-plano';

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
  avancar(ms: number): Acontecimento[] {
    return this.pausado ? [] : passarTempo(this.partida, Math.min(ms, QUADRO_MAXIMO));
  }
}

/** A semana em curso, a partir da 1. Na falência, a última que o jogador viveu. */
export const semanaAtual = ({ tempo, falida }: Partida): number =>
  falida ? SEMANA_FALENCIA : Math.floor(tempo / SEMANA) + 1;

/** Quanto da semana já passou, de 0 a 1. */
export const progressoDaSemana = ({ tempo, falida }: Partida): number =>
  falida ? 1 : (tempo % SEMANA) / SEMANA;

/** A semana em que o estoque volta a ficar cheio. A reposição acontece no fim da anterior. */
export const semanaDaReposicao = ({ tempo }: Partida): number =>
  (Math.floor(tempo / CICLO_REPOSICAO) + 1) * SEMANAS_REPOSICAO + 1;

/** O prazo que está correndo, ou nulo sem dívida. `faltam` conta a semana em curso. */
export function prazoDaDivida(partida: Partida): { semana: number; faltam: number } | null {
  if (restante(partida.divida) === 0) return null;
  const atual = semanaAtual(partida);
  const semana = atual <= SEMANA_MULTA ? SEMANA_MULTA : SEMANA_FALENCIA;
  return { semana, faltam: semana - atual + 1 };
}

/**
 * Tudo o que muda com o tempo. Para em cada virada de semana do intervalo, para
 * várias vencidas de uma vez darem o mesmo que uma por uma.
 */
export function passarTempo(partida: Partida, ms: number): Acontecimento[] {
  const acontecimentos: Acontecimento[] = [];
  if (!(ms > 0 && Number.isFinite(ms))) return acontecimentos;
  const fim = partida.tempo + ms;
  while (partida.tempo < fim && !partida.falida) {
    const terminada = semanaAtual(partida);
    const virada = terminada * SEMANA;
    partida.tempo = Math.min(fim, virada);
    if (partida.tempo === virada) acontecimentos.push(...virarSemana(partida, terminada));
  }
  return acontecimentos;
}

function virarSemana(partida: Partida, terminada: number): Acontecimento[] {
  if (terminada % SEMANAS_REPOSICAO === 0) partida.estoque = { ...ESTOQUE_INICIAL };
  const daDivida = vencerSemana(partida, terminada);
  if (partida.falida) {
    desistirDaCompra(partida); // o dinheiro do resumo final não fica preso em uma compra sem lugar
    return daDivida; // a semana seguinte não começa
  }
  return [{ tipo: 'nova-semana', semana: terminada + 1 }, ...daDivida];
}
