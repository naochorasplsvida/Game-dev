import { TRABALHOS, type Faixa, type IdTrabalho } from './catalogo-trabalhos';
import { pontoDeUso } from './construcao';
import type { Partida } from './partida';
import type { Acontecimento } from './relogio';
import { sortear } from './sorteio';
import { MINUTO, SEMANA } from './tempo';

export const MAXIMO_OFERTAS = 6;
/** Nas primeiras semanas, sempre há pelo menos este número de trabalhos fáceis. */
export const FACEIS_GARANTIDOS = 2;
export const SEMANAS_GARANTIDAS = 8;
/**
 * Chance de um pedido ser fácil, a de 2 estrelas em docs/BALANCEAMENTO.md. Os outros
 * ainda não são oferecidos e não entram na lista, que por isso pode ficar vazia.
 * Provisório: a reputação vai escolher a faixa.
 */
const CHANCE_DE_FACIL = 0.6;
/** Limites do sorteio, em ms de jogo. */
const ENTRE_OFERTAS = [1.5 * MINUTO, 5.5 * MINUTO] as const;
const TEMPO_NA_LISTA = [5 * MINUTO, 15 * MINUTO] as const;
/** Folga, em pixels, entre o personagem e o lugar de quem usa o computador. */
const NO_LUGAR = 1;

/** Todos os momentos são no tempo da partida, em ms. */
export interface Trabalhos {
  /** De onde sai o próximo sorteio. */
  semente: number;
  /** Quando pode surgir a próxima oferta. */
  proximaOferta: number;
  ultimoId: number;
  /** Na ordem de chegada. */
  ofertas: Oferta[];
  atual: TrabalhoAtual | null;
}

export interface Oferta {
  id: number;
  trabalho: IdTrabalho;
  /** Quando sai da lista. */
  some: number;
}

/** Pagamento e duração são os combinados no aceite, e não mudam mais. */
export interface TrabalhoAtual {
  trabalho: IdTrabalho;
  paga: number;
  total: number;
  vence: number;
  /** O que foi feito até a última parada. O total de agora está em `andamento`. */
  feito: number;
  /** Nulo em pausa. */
  trabalhando: { computador: number; desde: number } | null;
}

/** A conta de um prazo vencido, em centavos: `combinado - faltou - desconto = recebido`. */
export interface ContaVencida {
  trabalho: IdTrabalho;
  /** Parte pronta, de 0 a 99. */
  pronto: number;
  combinado: number;
  faltou: number;
  desconto: number;
  recebido: number;
}

export type RecusaTrabalho =
  | 'falida' | 'ultima-chance'
  | 'sem-computador'
  /** Já há um trabalho aceito. */
  | 'ocupado'
  | 'fora-da-lista'
  | 'sem-trabalho'
  /** O personagem não está no lugar de quem usa o computador. */
  | 'longe';

export function criarTrabalhos(semente: number): Trabalhos {
  const trabalhos: Trabalhos = { semente, proximaOferta: 0, ultimoId: 0, ofertas: [], atual: null };
  renovarLista(trabalhos, 0);
  return trabalhos;
}

const encerrada = ({ falida, ultimaChance }: Partida): 'falida' | 'ultima-chance' | null =>
  falida ? 'falida' : ultimaChance ? 'ultima-chance' : null;

const temComputador = ({ objetos }: Partida): boolean => objetos.some((o) => o.tipo === 'kit-basico');

/** Por que a oferta não pode ser aceita agora, ou nulo se pode. */
export function recusaDeAceitar(partida: Partida, oferta: number): RecusaTrabalho | null {
  const fim = encerrada(partida);
  if (fim) return fim;
  if (!temComputador(partida)) return 'sem-computador';
  if (partida.trabalhos.atual) return 'ocupado';
  return partida.trabalhos.ofertas.some((o) => o.id === oferta) ? null : 'fora-da-lista';
}

/** Tira a oferta da lista e começa a contar o prazo. O trabalho só anda com `trabalhar`. */
export function aceitar(partida: Partida, oferta: number): RecusaTrabalho | null {
  const recusa = recusaDeAceitar(partida, oferta);
  if (recusa) return recusa;
  const { trabalhos, tempo } = partida;
  const { trabalho } = trabalhos.ofertas.find((o) => o.id === oferta)!;
  const { paga, duracao, prazo } = TRABALHOS[trabalho];
  trabalhos.ofertas = trabalhos.ofertas.filter((o) => o.id !== oferta);
  trabalhos.atual = { trabalho, paga, total: duracao, vence: tempo + prazo * SEMANA, feito: 0, trabalhando: null };
  garantirFaceis(trabalhos, tempo);
  return null;
}

function noComputador({ objetos, personagem }: Partida, id: number): boolean {
  const computador = objetos.find((o) => o.id === id && o.tipo === 'kit-basico');
  if (!computador) return false;
  const lugar = pontoDeUso(computador);
  return Math.hypot(personagem.x - lugar.x, personagem.y - lugar.y) <= NO_LUGAR;
}

/** Por que não dá para trabalhar neste computador agora, ou nulo se dá. */
export function recusaDeTrabalhar(partida: Partida, computador: number): RecusaTrabalho | null {
  const fim = encerrada(partida);
  if (fim) return fim;
  if (!partida.trabalhos.atual) return 'sem-trabalho';
  return noComputador(partida, computador) ? null : 'longe';
}

/** Começa ou continua o trabalho aceito. Repetir não muda nada. */
export function trabalhar(partida: Partida, computador: number): RecusaTrabalho | null {
  const recusa = recusaDeTrabalhar(partida, computador);
  if (recusa) return recusa;
  const atual = partida.trabalhos.atual!;
  if (atual.trabalhando?.computador === computador) return null;
  pararDeTrabalhar(partida);
  atual.trabalhando = { computador, desde: partida.tempo };
  return null;
}

/** Guarda o que foi feito. O prazo continua correndo. Diz se estava trabalhando. */
export function pararDeTrabalhar({ tempo, trabalhos: { atual } }: Partida): boolean {
  if (!atual?.trabalhando) return false;
  atual.feito = feitoAte(atual, tempo);
  atual.trabalhando = null;
  return true;
}

/** Calculado pelo começo, e não somado a cada quadro, para não depender de como o tempo foi dividido. */
const feitoAte = ({ feito, trabalhando }: TrabalhoAtual, tempo: number): number =>
  feito + (trabalhando ? tempo - trabalhando.desde : 0);

const parte = (feito: number, total: number): number => Math.floor((100 * feito) / total);

export interface Andamento {
  trabalho: IdTrabalho;
  paga: number;
  /** De 0 a 99. */
  pronto: number;
  /** Trabalho que falta e prazo que resta, em ms de jogo. */
  falta: number;
  prazo: number;
  /** Ainda dá tempo, se não parar mais. */
  daTempo: boolean;
  trabalhando: boolean;
}

/** O trabalho aceito, como está agora, ou nulo sem nenhum. */
export function andamento({ tempo, trabalhos: { atual } }: Partida): Andamento | null {
  if (!atual) return null;
  const feito = feitoAte(atual, tempo);
  const falta = atual.total - feito;
  const prazo = atual.vence - tempo;
  return {
    trabalho: atual.trabalho, paga: atual.paga, pronto: parte(feito, atual.total),
    falta, prazo, daTempo: falta <= prazo, trabalhando: atual.trabalhando !== null,
  };
}

/** Parte pronta menos um quarto do que faltou, para baixo. Uma divisão só, no fim. */
export function pagamentoVencido(paga: number, feito: number, total: number): number {
  return Math.floor((paga * Math.max(0, 5 * feito - total)) / (4 * total));
}

/** Para se o personagem saiu do lugar ou se o computador mudou. Chamar antes de o tempo passar. */
export function conferirLugar(partida: Partida): void {
  const trabalhando = partida.trabalhos.atual?.trabalhando;
  if (trabalhando && !noComputador(partida, trabalhando.computador)) pararDeTrabalhar(partida);
}

const momentoDaEntrega = ({ feito, total, trabalhando }: TrabalhoAtual): number =>
  (trabalhando ? trabalhando.desde + total - feito : Infinity);

/** O próximo momento em que algo muda nos trabalhos. O tempo precisa parar nele. */
export function proximoMomento({ trabalhos: { atual, ofertas, proximaOferta } }: Partida): number {
  return Math.min(
    proximaOferta, ...ofertas.map((o) => o.some),
    ...(atual ? [atual.vence, momentoDaEntrega(atual)] : []),
  );
}

/** O que acontece com os trabalhos neste instante. Pronto junto com o fim do prazo vale como no prazo. */
export function atualizarTrabalhos(partida: Partida): Acontecimento[] {
  const { tempo, trabalhos } = partida;
  const { atual } = trabalhos;
  const acontecimentos: Acontecimento[] = [];
  if (atual && tempo >= momentoDaEntrega(atual)) {
    acontecimentos.push({ tipo: 'trabalho-entregue', trabalho: atual.trabalho, recebido: atual.paga });
    partida.dinheiro += atual.paga;
    trabalhos.atual = null;
  } else if (atual && tempo >= atual.vence) {
    const conta = contaVencida(atual, tempo);
    acontecimentos.push({ tipo: 'prazo-vencido', ...conta });
    partida.dinheiro += conta.recebido;
    trabalhos.atual = null;
  }
  const nova = renovarLista(trabalhos, tempo);
  if (nova && !trabalhos.atual && temComputador(partida)) {
    acontecimentos.push({ tipo: 'trabalho-novo', oferta: nova.id, trabalho: nova.trabalho });
  }
  return acontecimentos;
}

function contaVencida(atual: TrabalhoAtual, tempo: number): ContaVencida {
  const { trabalho, paga, total } = atual;
  const feito = Math.floor(feitoAte(atual, tempo));
  const recebido = pagamentoVencido(paga, feito, total);
  const faltou = paga - Math.floor((paga * feito) / total);
  return { trabalho, pronto: parte(feito, total), combinado: paga, faltou, desconto: paga - faltou - recebido, recebido };
}

/** Tira as ofertas que acabaram e põe a que chegou. Devolve a nova, se a lista estava vazia. */
function renovarLista(trabalhos: Trabalhos, tempo: number): Oferta | null {
  trabalhos.ofertas = trabalhos.ofertas.filter((o) => o.some > tempo);
  const vazia = trabalhos.ofertas.length === 0;
  let nova: Oferta | null = null;
  if (tempo >= trabalhos.proximaOferta) {
    const facil = sortear(trabalhos) < CHANCE_DE_FACIL;
    if (facil && trabalhos.ofertas.length < MAXIMO_OFERTAS) nova = ofertar(trabalhos, 'facil', tempo);
    trabalhos.proximaOferta = tempo + entre(trabalhos, ENTRE_OFERTAS);
  }
  garantirFaceis(trabalhos, tempo);
  return vazia ? nova : null;
}

function garantirFaceis(trabalhos: Trabalhos, tempo: number): void {
  if (tempo >= SEMANAS_GARANTIDAS * SEMANA) return;
  const faceis = trabalhos.ofertas.filter((o) => TRABALHOS[o.trabalho].faixa === 'facil').length;
  for (let i = faceis; i < FACEIS_GARANTIDOS; i++) ofertar(trabalhos, 'facil', tempo);
}

/** Dentro da faixa, todos têm a mesma chance, mesmo os que já estão na lista. */
function ofertar(trabalhos: Trabalhos, faixa: Faixa, tempo: number): Oferta {
  const daFaixa = (Object.keys(TRABALHOS) as IdTrabalho[]).filter((id) => TRABALHOS[id].faixa === faixa);
  const trabalho = daFaixa[Math.floor(sortear(trabalhos) * daFaixa.length)]!;
  const oferta = { id: ++trabalhos.ultimoId, trabalho, some: tempo + entre(trabalhos, TEMPO_NA_LISTA) };
  trabalhos.ofertas = [...trabalhos.ofertas, oferta];
  return oferta;
}

const entre = (trabalhos: Trabalhos, [de, ate]: readonly [number, number]): number =>
  de + Math.floor(sortear(trabalhos) * (ate - de + 1));
