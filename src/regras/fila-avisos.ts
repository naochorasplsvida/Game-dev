import type { Acontecimento } from './relogio';

/** O que aparece para o jogador sem parar o jogo. */
export type Recado =
  | { tipo: 'emprestimo' }
  /** `ultima-semana` não tem texto: na vez dela, abre a janela do vencimento ou dá lugar ao próximo. */
  | Extract<Acontecimento, { tipo: 'nova-semana' | 'ultima-semana' | 'multa' }>
  | RecadoDeTrabalho
  /** Última semana com o automático ligado. Com o saldo de agora, `falta` é zero se ele consegue quitar. */
  | { tipo: 'automatico-ligado'; semana: number; centavos: number; falta: number };

export type RecadoDeTrabalho =
  Extract<Acontecimento, { tipo: 'trabalho-entregue' | 'prazo-vencido' | 'trabalho-novo' }>;

/** Por quanto tempo cada um fica visível, em ms. */
const DURACAO = { central: 2500, cartao: 12_000 };

const central = ({ tipo }: Recado): boolean => tipo === 'nova-semana';
export const daDivida = ({ tipo }: Recado): boolean =>
  tipo === 'ultima-semana' || tipo === 'multa' || tipo === 'automatico-ligado';
export const trabalhoNovo = ({ tipo }: Recado): boolean => tipo === 'trabalho-novo';
/** Conta o que entrou no saldo, e por isso nunca se perde. */
const resultado = ({ tipo }: Recado): boolean => tipo === 'trabalho-entregue' || tipo === 'prazo-vencido';

/** Um aviso por vez, na ordem em que chegam. Um aviso novo toma o lugar do antigo do mesmo assunto. */
export class FilaAvisos {
  private espera: Recado[] = [];
  private resta = 0;
  /** O da vez. Pode estar escondido, se o jogador estiver ocupado. */
  atual: Recado | null = null;

  receber(recado: Recado): void {
    if (central(recado)) this.descartar(central);
    if (daDivida(recado)) this.descartar(daDivida);
    if (trabalhoNovo(recado)) this.descartar(trabalhoNovo);
    // O vencimento não espera cartão nenhum: a semana pode acabar antes. Os resultados vêm depois dele.
    const adiados = recado.tipo === 'ultima-semana' ? this.tirar((r) => !central(r)).filter(resultado) : [];
    this.espera.push(recado, ...adiados);
  }

  /** Se há um deste tipo, na vez ou à espera. */
  tem(tipo: Recado['tipo']): boolean {
    return this.atual?.tipo === tipo || this.espera.some((r) => r.tipo === tipo);
  }

  /**
   * Chamar a cada quadro em que os avisos podem aparecer. `segurado` é com o
   * ponteiro ou o foco nele, e só vale enquanto nenhum outro espera.
   */
  avancar(ms: number, segurado = false): void {
    if (this.atual && !(segurado && this.espera.length === 0)) this.resta -= ms;
    if (this.atual && this.resta > 0) return;
    this.atual = this.espera.shift() ?? null;
    if (this.atual) this.resta = central(this.atual) ? DURACAO.central : DURACAO.cartao;
  }

  encerrar(): void {
    this.resta = 0;
    this.atual = null;
  }

  descartar(quais: (recado: Recado) => boolean): void {
    this.tirar(quais);
  }

  private tirar(quais: (recado: Recado) => boolean): Recado[] {
    const tirados = [this.atual, ...this.espera].filter((r) => r !== null).filter(quais);
    this.espera = this.espera.filter((r) => !quais(r));
    if (this.atual && quais(this.atual)) this.encerrar();
    return tirados;
  }

  esvaziar(): void {
    this.descartar(() => true);
  }
}
