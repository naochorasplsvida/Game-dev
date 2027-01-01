import { maximoParaPagar, pagar, recusaDoPagamento, type RecusaPagamento } from './divida';
import { lerDinheiro, restante, type Partida } from './partida';
import type { Acontecimento } from './relogio';

export type EstadoDivida =
  | { tipo: 'fechada' }
  /** `pagou` é o pagamento que acabou de ser feito, para a tela contar. */
  | { tipo: 'resumo'; pagou: number | null }
  /** `texto` é o que está no campo, como o jogador escreveu. */
  | { tipo: 'valor'; texto: string }
  /** `texto` é o do campo, se veio dele, ou nulo se veio de Quitar tudo. */
  | { tipo: 'confirmando'; centavos: number; texto: string | null }
  /** `agora` é logo depois do último pagamento. */
  | { tipo: 'quitado'; agora: boolean };

export type MotivoValor = RecusaPagamento | 'vazio' | 'ambiguo' | 'invalido';

/** Uma vírgula no fim é de quem ainda vai digitar os centavos. */
const ler = (texto: string): ReturnType<typeof lerDinheiro> => lerDinheiro(texto.trim().replace(/,$/, ''));

/** Por que o valor escrito não pode ser pago, ou nulo se pode. */
export function motivoDoValor(partida: Partida, texto: string): MotivoValor | null {
  const leitura = ler(texto);
  return 'erro' in leitura ? leitura.erro : recusaDoPagamento(partida, leitura.centavos);
}

/** Estados da janela da dívida. Só `confirmar` altera a partida. */
export class ModoDivida {
  estado: EstadoDivida = { tipo: 'fechada' };

  constructor(private readonly partida: Partida) {}

  get aberta(): boolean {
    return this.estado.tipo !== 'fechada';
  }

  abrir(): void {
    if (this.aberta) return;
    this.estado = restante(this.partida.divida) === 0
      ? { tipo: 'quitado', agora: false }
      : { tipo: 'resumo', pagou: null };
  }

  fechar(): void {
    this.estado = { tipo: 'fechada' };
  }

  /** Volta um nível. O valor escrito se mantém ao sair da confirmação. */
  voltar(): void {
    const { estado } = this;
    if (estado.tipo === 'valor') this.estado = { tipo: 'resumo', pagou: null };
    else if (estado.tipo !== 'confirmando') this.fechar();
    else if (estado.texto === null) this.estado = { tipo: 'resumo', pagou: null };
    else this.estado = { tipo: 'valor', texto: estado.texto };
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
    const centavos = restante(this.partida.divida);
    const pode = recusaDoPagamento(this.partida, centavos) === null;
    this.estado = pode ? { tipo: 'confirmando', centavos, texto: null } : { tipo: 'resumo', pagou: null };
    return pode;
  }

  escrever(texto: string): void {
    if (this.estado.tipo === 'valor') this.estado = { tipo: 'valor', texto };
  }

  /** Pede a confirmação do valor escrito. Falso se ele não for aceito. */
  continuar(): boolean {
    if (this.estado.tipo !== 'valor') return false;
    const { texto } = this.estado;
    const leitura = ler(texto);
    if ('erro' in leitura || recusaDoPagamento(this.partida, leitura.centavos)) return false;
    this.estado = { tipo: 'confirmando', centavos: leitura.centavos, texto };
    return true;
  }

  /** Paga. Nulo se a regra recusar: nada é descontado e a tela volta para onde estava. */
  confirmar(): Acontecimento[] | null {
    if (this.estado.tipo !== 'confirmando') return null;
    const { centavos } = this.estado;
    const { recusa, acontecimentos } = pagar(this.partida, centavos);
    if (recusa) {
      this.voltar();
      return null;
    }
    this.estado = restante(this.partida.divida) === 0
      ? { tipo: 'quitado', agora: true }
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
