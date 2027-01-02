import {
  ligarAutomatico, maximoParaPagar, pagar, recusaDeQuitar, recusaDoPagamento, type RecusaPagamento,
} from './divida';
import { lerDinheiro, restante, type Partida } from './partida';
import {
  encerrarPartida, pagarNaUltimaChance, prazoDaDivida, semanaAtual, type Acontecimento,
} from './relogio';

export type EstadoDivida =
  | { tipo: 'fechada' }
  /** `pagou` é o pagamento que acabou de ser feito, para a tela contar. */
  | { tipo: 'resumo'; pagou: number | null }
  /** `texto` é o que está no campo, como o jogador escreveu. */
  | { tipo: 'valor'; texto: string }
  /** `volta` é a tela de onde veio. */
  | { tipo: 'confirmando'; centavos: number; volta: EstadoDivida }
  /** `fim` é nulo ao abrir de novo, depois da quitação. */
  | { tipo: 'quitado'; fim: Quitacao | null }
  // As do vencimento, que o jogo abre sozinho.
  | { tipo: 'pergunta' }
  /** `perguntou`: o jogador acabou de responder que não vai pagar agora. */
  | { tipo: 'consequencia'; perguntou: boolean }
  /** O último prazo venceu, e a partida espera a resposta. */
  | { tipo: 'ultima-chance' }
  | { tipo: 'encerrando' };

export interface Quitacao {
  /** A semana em que a dívida acabou. */
  semana: number;
  /** Quanto o pagamento automático descontou, ou nulo se foi o jogador que pagou. */
  automatico: number | null;
}

export type MotivoValor = RecusaPagamento | 'vazio' | 'ambiguo' | 'invalido';

/** Uma vírgula no fim é de quem ainda vai digitar os centavos. */
const ler = (texto: string): ReturnType<typeof lerDinheiro> => lerDinheiro(texto.trim().replace(/,$/, ''));

/** Por que o valor escrito não pode ser pago, ou nulo se pode. */
export function motivoDoValor(partida: Partida, texto: string): MotivoValor | null {
  const leitura = ler(texto);
  return 'erro' in leitura ? leitura.erro : recusaDoPagamento(partida, leitura.centavos);
}

/**
 * O que mostrar no começo da última semana de um prazo. Consultar só na hora de
 * mostrar: o saldo pode mudar enquanto o aviso espera. Nulo se não há mais dívida.
 */
export function avisoDoVencimento(partida: Partida): 'pergunta' | 'consequencia' | 'automatico' | null {
  if (restante(partida.divida) === 0) return null;
  if (recusaDeQuitar(partida) !== null) return 'consequencia';
  return partida.divida.automatico ? 'automatico' : 'pergunta';
}

/** Na última semana, quanto falta para o automático quitar com o saldo de agora. Nulo fora dela ou desligado. */
export function faltaAoAutomatico(partida: Partida): number | null {
  if (!partida.divida.automatico || prazoDaDivida(partida)?.faltam !== 1) return null;
  return restante(partida.divida) - maximoParaPagar(partida);
}

/** As quatro telas que o jogo abre sem o jogador pedir. */
export const doVencimento = ({ tipo }: EstadoDivida): boolean =>
  tipo === 'pergunta' || tipo === 'consequencia' || tipo === 'ultima-chance' || tipo === 'encerrando';

/** Estados da janela da dívida. O dinheiro só sai em `confirmar`. */
export class ModoDivida {
  estado: EstadoDivida = { tipo: 'fechada' };

  constructor(private readonly partida: Partida) {}

  get aberta(): boolean {
    return this.estado.tipo !== 'fechada';
  }

  abrir(): void {
    if (this.aberta) return;
    this.estado = restante(this.partida.divida) === 0
      ? { tipo: 'quitado', fim: null }
      : { tipo: 'resumo', pagou: null };
  }

  /** Abre a janela na tela que o vencimento pede. Falso se não há o que responder. */
  vencer(): boolean {
    const aviso = avisoDoVencimento(this.partida);
    if (this.partida.falida) return false;
    if (this.partida.ultimaChance) this.estado = { tipo: 'ultima-chance' };
    else if (aviso === 'pergunta') this.estado = { tipo: 'pergunta' };
    else if (aviso === 'consequencia') this.estado = { tipo: 'consequencia', perguntou: false };
    else return false;
    return true;
  }

  /** O pagamento automático acabou de quitar a dívida no fim de `semana`. */
  mostrarAutomatico(centavos: number, semana: number): void {
    this.estado = { tipo: 'quitado', fim: { semana, automatico: centavos } };
  }

  fechar(): void {
    this.estado = { tipo: 'fechada' };
  }

  /** O X: fecha de vez. A pergunta ainda diz o que acontece, e a última chance exige resposta. */
  dispensar(): void {
    if (this.estado.tipo === 'pergunta') this.recusarPagar();
    else if (!this.partida.ultimaChance) this.fechar();
  }

  /** Volta um nível. O valor escrito se mantém ao sair da confirmação. */
  voltar(): void {
    const { estado } = this;
    switch (estado.tipo) {
      case 'valor': this.estado = { tipo: 'resumo', pagou: null }; break;
      case 'confirmando': this.estado = estado.volta; break;
      case 'pergunta': this.recusarPagar(); break;
      case 'encerrando': this.estado = { tipo: 'ultima-chance' }; break;
      case 'ultima-chance': break;
      default: this.fechar();
    }
  }

  /** Agora não, na pergunta; Não pagar, na última chance. */
  recusarPagar(): void {
    if (this.estado.tipo === 'pergunta') this.estado = { tipo: 'consequencia', perguntou: true };
    else if (this.estado.tipo === 'ultima-chance') this.estado = { tipo: 'encerrando' };
  }

  /** Pagar agora, na pergunta ou na última chance. */
  pagarAgora(): void {
    const { estado } = this;
    if (estado.tipo !== 'pergunta' && estado.tipo !== 'ultima-chance') return;
    this.estado = { tipo: 'confirmando', centavos: restante(this.partida.divida), volta: estado };
  }

  /** Na consequência: o jogo paga no vencimento. */
  aceitarAutomatico(): void {
    if (this.estado.tipo !== 'consequencia') return;
    ligarAutomatico(this.partida, true);
    this.fechar();
  }

  /** Na consequência: o próprio jogador paga. Falso se nada puder ser pago. */
  irPagar(): boolean {
    if (this.estado.tipo !== 'consequencia' || maximoParaPagar(this.partida) === 0) return false;
    this.estado = { tipo: 'resumo', pagou: null };
    return true;
  }

  /** A chave do resumo. */
  alternarAutomatico(): void {
    if (this.estado.tipo !== 'resumo') return;
    ligarAutomatico(this.partida, !this.partida.divida.automatico);
    this.estado = { ...this.estado };
  }

  /** O jogador confirmou que não paga. Vazio se a partida não esperava essa resposta. */
  encerrar(): Acontecimento[] {
    if (this.estado.tipo !== 'encerrando') return [];
    this.fechar();
    return encerrarPartida(this.partida);
  }

  /** Falso se não houver nada que possa ser pago. */
  pagarParte(): boolean {
    if (this.estado.tipo !== 'resumo') return false;
    const pode = maximoParaPagar(this.partida) > 0;
    this.estado = pode ? { tipo: 'valor', texto: '' } : { tipo: 'resumo', pagou: null };
    return pode;
  }

  /** Falso se não der para pagar tudo. */
  quitarTudo(): boolean {
    if (this.estado.tipo !== 'resumo') return false;
    const resumo: EstadoDivida = { tipo: 'resumo', pagou: null };
    const pode = recusaDeQuitar(this.partida) === null;
    this.estado = pode ? { tipo: 'confirmando', centavos: restante(this.partida.divida), volta: resumo } : resumo;
    return pode;
  }

  escrever(texto: string): void {
    if (this.estado.tipo === 'valor') this.estado = { tipo: 'valor', texto };
  }

  /** Pede a confirmação do valor escrito. Falso se ele não for aceito. */
  continuar(): boolean {
    if (this.estado.tipo !== 'valor') return false;
    const { estado } = this;
    const leitura = ler(estado.texto);
    if ('erro' in leitura || recusaDoPagamento(this.partida, leitura.centavos)) return false;
    this.estado = { tipo: 'confirmando', centavos: leitura.centavos, volta: estado };
    return true;
  }

  /** Paga. Nulo se a regra recusar: nada é descontado e a tela volta para onde estava. */
  confirmar(): Acontecimento[] | null {
    if (this.estado.tipo !== 'confirmando') return null;
    const { centavos } = this.estado;
    const semana = semanaAtual(this.partida); // antes de pagar: na última chance, a seguinte começa em seguida
    const { recusa, acontecimentos } = this.partida.ultimaChance
      ? pagarNaUltimaChance(this.partida)
      : pagar(this.partida, centavos);
    if (recusa) {
      this.voltar();
      return null;
    }
    this.estado = restante(this.partida.divida) === 0
      ? { tipo: 'quitado', fim: { semana, automatico: null } }
      : { tipo: 'resumo', pagou: centavos };
    return acontecimentos;
  }
}

/** O que impede de quitar agora, na ordem em que o jogador precisa resolver. Nulo se nada impede. */
export function impedimento(
  partida: Partida,
): 'sem-saldo' | 'reserva-total' | 'reserva-parcial' | 'saldo-menor' | null {
  const falta = restante(partida.divida);
  const maximo = maximoParaPagar(partida);
  if (maximo === falta) return null;
  if (partida.dinheiro <= 0) return 'sem-saldo';
  if (maximo === 0) return 'reserva-total';
  return maximo < partida.dinheiro ? 'reserva-parcial' : 'saldo-menor';
}

const INTEIROS_MAXIMO = 9;
const milhares = (digitos: string): string => digitos.replace(/\B(?=(\d{3})+$)/g, '.');

/** Um valor como se escreve no campo: "1.234,50". */
export function paraCampo(centavos: number): string {
  const resto = centavos % 100;
  return milhares(String(Math.floor(centavos / 100))) + (resto ? `,${String(resto).padStart(2, '0')}` : '');
}

export type Tecla = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'apagar';

/** O texto do campo depois de uma tecla do jogo. Ela põe os pontos de milhar e ignora o que não cabe. */
export function digitar(texto: string, tecla: Tecla): string {
  const leitura = ler(texto);
  if ('erro' in leitura && leitura.erro !== 'vazio') {
    // Escrito em um teclado físico: mexer nos separadores mudaria o valor.
    return tecla === 'apagar' ? texto.slice(0, -1) : texto + tecla;
  }
  const [inteiros = '', centavos] = texto.trim().replace(/^R\$\s*/i, '').replaceAll('.', '').split(',');
  const montar = (i: string, c?: string): string => milhares(i) + (c === undefined ? '' : `,${c}`);
  if (tecla === 'apagar') {
    if (centavos === undefined) return montar(inteiros.slice(0, -1));
    return montar(inteiros, centavos === '' ? undefined : centavos.slice(0, -1));
  }
  if (tecla === ',') return centavos === undefined ? montar(inteiros || '0', '') : texto;
  if (centavos !== undefined) return centavos.length < 2 ? montar(inteiros, centavos + tecla) : texto;
  if (/^0*$/.test(inteiros)) return tecla;
  return inteiros.length < INTEIROS_MAXIMO ? montar(inteiros + tecla) : texto;
}

/** Soma ao valor do campo, sem passar do que pode ser pago. Vazio ou ilegível conta como zero. */
export function somar(partida: Partida, texto: string, centavos: number): string {
  const leitura = ler(texto);
  const atual = 'erro' in leitura ? 0 : leitura.centavos;
  return paraCampo(Math.min(atual + centavos, maximoParaPagar(partida)));
}
