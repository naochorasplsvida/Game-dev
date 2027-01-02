import {
  SEMANA_FALENCIA, SEMANA_MULTA, pagar, vencerSemana, type FalhaDoAutomatico, type Pagamento,
} from './divida';
import { ESTOQUE_INICIAL, desistirDaCompra } from './loja';
import { restante, type Partida } from './partida';
import { SEMANA } from './tempo';
import { atualizarTrabalhos, conferirLugar, proximoMomento, type ContaVencida } from './trabalhos';
import type { IdTrabalho } from './catalogo-trabalhos';

export { SEMANA };

const SEMANAS_REPOSICAO = 7;
export const CICLO_REPOSICAO = SEMANAS_REPOSICAO * SEMANA;
/** Maior quadro que conta. Acima disso o aparelho esteve suspenso, e não com o jogo em execução. */
export const QUADRO_MAXIMO = 5000;

/** O que as regras contam à interface, na ordem em que aconteceu. Valores em centavos, daquele momento. */
export type Acontecimento =
  | { tipo: 'nova-semana'; semana: number }
  /** Começou a última semana de um prazo: a da multa ou a da falência. */
  | { tipo: 'ultima-semana' }
  /** `restante` já inclui a multa. */
  | { tipo: 'multa'; multa: number; restante: number; falha: FalhaDoAutomatico }
  | { tipo: 'falencia'; causa: CausaFalencia }
  /** O jogo quitou sozinho no fim de `semana`. Vem antes da `quitacao`. */
  | { tipo: 'pagamento-automatico'; centavos: number; semana: number }
  | { tipo: 'quitacao' }
  /** Pronto no prazo. O dinheiro já entrou. */
  | { tipo: 'trabalho-entregue'; trabalho: IdTrabalho; recebido: number }
  /** O prazo acabou antes. O que foi recebido, que pode ser zero, já entrou. */
  | ({ tipo: 'prazo-vencido' } & ContaVencida)
  /** Chegou com a lista vazia, para quem tem computador e nenhum trabalho. As outras chegam em silêncio. */
  | { tipo: 'trabalho-novo'; oferta: number; trabalho: IdTrabalho };

/** `recusou` é ter como quitar e escolher encerrar a partida. */
export type CausaFalencia = 'prazo' | 'automatico-sem-saldo' | 'recusou';

/**
 * `janela` é qualquer janela grande, como a loja. `segundo-plano` é o jogador fora do
 * jogo, em outra aba, aplicativo ou janela, até voltar a usar este (ver `Presenca`).
 */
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

/** O último prazo venceu, e a semana seguinte não começou. */
const noFimDoPrazo = ({ falida, ultimaChance }: Partida): boolean => falida || ultimaChance !== null;

/** A semana em curso, a partir da 1. Na falência e na última chance, a última que o jogador viveu. */
export const semanaAtual = (partida: Partida): number =>
  noFimDoPrazo(partida) ? SEMANA_FALENCIA : Math.floor(partida.tempo / SEMANA) + 1;

/** Quanto da semana já passou, de 0 a 1. */
export const progressoDaSemana = (partida: Partida): number =>
  noFimDoPrazo(partida) ? 1 : (partida.tempo % SEMANA) / SEMANA;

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
 * Tudo o que muda com o tempo. Para em cada momento em que algo acontece, para
 * vários de uma vez darem o mesmo que um por um. No mesmo instante, os trabalhos
 * vêm antes da virada da semana, para o pagamento deles contar no vencimento da
 * dívida. Se parar na última chance, guarda o que faltava passar.
 */
export function passarTempo(partida: Partida, ms: number): Acontecimento[] {
  const acontecimentos: Acontecimento[] = [];
  if (!(ms > 0 && Number.isFinite(ms)) || noFimDoPrazo(partida)) return acontecimentos;
  conferirLugar(partida);
  const fim = partida.tempo + ms;
  while (partida.tempo < fim && !noFimDoPrazo(partida)) {
    const terminada = semanaAtual(partida);
    const virada = terminada * SEMANA;
    partida.tempo = Math.max(partida.tempo, Math.min(fim, virada, proximoMomento(partida)));
    acontecimentos.push(...atualizarTrabalhos(partida));
    if (partida.tempo === virada) acontecimentos.push(...virarSemana(partida, terminada));
  }
  if (partida.ultimaChance) partida.ultimaChance.sobra = fim - partida.tempo;
  return acontecimentos;
}

function virarSemana(partida: Partida, terminada: number): Acontecimento[] {
  const daDivida = vencerSemana(partida, terminada);
  if (partida.falida) {
    encerrarPendencias(partida);
    return daDivida; // a semana seguinte não começa
  }
  if (partida.ultimaChance) return daDivida;
  const nova = comecarSemana(partida, terminada + 1);
  // A quitação é da semana que terminou; a multa e o aviso do prazo, da que começa.
  return restante(partida.divida) === 0 ? [...daDivida, nova] : [nova, ...daDivida];
}

/** Na falência, o dinheiro de uma compra sem lugar volta para o resumo final, e o trabalho acaba sem pagamento. */
function encerrarPendencias(partida: Partida): void {
  desistirDaCompra(partida);
  partida.trabalhos.atual = null;
}

function comecarSemana(partida: Partida, semana: number): Acontecimento {
  if ((semana - 1) % SEMANAS_REPOSICAO === 0) partida.estoque = { ...ESTOQUE_INICIAL };
  return { tipo: 'nova-semana', semana };
}

/** Quita a dívida depois do último prazo. A semana seguinte começa e o tempo guardado corre. */
export function pagarNaUltimaChance(partida: Partida): Pagamento {
  const { ultimaChance } = partida;
  partida.ultimaChance = null;
  const pagamento = pagar(partida, restante(partida.divida));
  if (pagamento.recusa || !ultimaChance) {
    partida.ultimaChance = ultimaChance;
    return pagamento;
  }
  return {
    recusa: null,
    acontecimentos: [
      ...pagamento.acontecimentos,
      comecarSemana(partida, SEMANA_FALENCIA + 1),
      ...passarTempo(partida, ultimaChance.sobra),
    ],
  };
}

/** O jogador tinha como quitar e preferiu a falência. O tempo guardado não corre mais. */
export function encerrarPartida(partida: Partida): Acontecimento[] {
  if (!partida.ultimaChance) return [];
  partida.ultimaChance = null;
  partida.falida = true;
  encerrarPendencias(partida);
  return [{ tipo: 'falencia', causa: 'recusou' }];
}
