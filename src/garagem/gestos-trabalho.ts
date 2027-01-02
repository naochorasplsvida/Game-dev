/** Colunas de src/assets/kit-trabalhando.png e duração de cada uma, em ms, como em docs/ESTILO-VISUAL.md. */
const ACOES = {
  sentar: [[0, 120], [1, 180], [2, 200]],
  digitar: [[3, 120], [4, 120]],
  mouse: [[5, 330], [6, 330]],
  cocar: [[7, 160], [8, 160]],
  pensar: [[9, 500], [10, 500], [11, 160], [10, 500]],
  levantar: [[2, 120], [1, 180], [0, 120]],
} as const satisfies Record<string, readonly (readonly [coluna: number, ms: number])[]>;
type Acao = keyof typeof ACOES;

/** Quadros de src/assets/tela-monitor.png: metade é código, metade é o jogo em teste. */
const QUADROS_DA_TELA = 8;
const CODIGO = 240;
const JOGO = 110;
/** A partir desta coluna ele está sentado, com o monitor ligado. */
const SENTADO = 2;

/** O que o personagem faz ao computador, quadro a quadro. Só aparência: não sabe nada do trabalho. */
export class GestosTrabalho {
  private acao: Acao = 'sentar';
  /** Quanto já passou e quanto dura a ação da vez, em ms. */
  private passou = 0;
  private dura = 0;
  private codigo = 0;
  private jogo = 0;

  /** Com `calmo`, ele só digita. `sortear` devolve de 0 a 1. */
  constructor(private readonly calmo: () => boolean, private readonly sortear: () => number = Math.random) {
    this.comecar('sentar');
  }

  /** Volta a sentar, se estava levantando. Pode ser repetido a cada quadro, como `levantar`. */
  sentar(): void {
    if (this.acao === 'levantar') this.comecar('sentar');
  }

  levantar(): void {
    if (this.acao !== 'levantar') this.comecar('levantar');
  }

  /** Já está em pé ao lado da cadeira. */
  get terminou(): boolean {
    return this.acao === 'levantar' && this.passou >= this.dura;
  }

  avancar(ms: number): void {
    for (let resta = ms; resta > 0 && !this.terminou;) {
      const passo = Math.min(resta, this.dura - this.passou);
      this.passou += passo;
      resta -= passo;
      if (this.acao === 'digitar') this.codigo += passo;
      if (this.acao === 'mouse') this.jogo += passo;
      if (this.passou >= this.dura && this.acao !== 'levantar') this.comecar(this.proxima());
    }
  }

  get coluna(): number {
    const quadros: readonly (readonly [number, number])[] = ACOES[this.acao];
    let t = this.acao === 'levantar' ? Math.min(this.passou, this.dura - 1) : this.passou % ciclo(this.acao);
    for (const [coluna, ms] of quadros) {
      if (t < ms) return coluna;
      t -= ms;
    }
    return quadros.at(-1)![0];
  }

  /** O quadro do monitor, ou nulo com ele desligado. */
  get tela(): number | null {
    if (this.coluna < SENTADO) return null;
    if (this.acao === 'mouse') return QUADROS_DA_TELA + (Math.floor(this.jogo / JOGO) % QUADROS_DA_TELA);
    return Math.floor(this.codigo / CODIGO) % QUADROS_DA_TELA;
  }

  private comecar(acao: Acao): void {
    this.acao = acao;
    this.passou = 0;
    this.dura = this.duracao(acao);
  }

  private duracao(acao: Acao): number {
    if (acao === 'digitar') return 2000 + this.sortear() * 2000;
    if (acao === 'mouse') return 2000 + this.sortear() * 1000;
    if (acao === 'cocar') return 4 * ciclo(acao);
    if (acao === 'pensar') return (this.sortear() < 0.5 ? 1 : 2) * ciclo(acao);
    return ciclo(acao);
  }

  /** Volta sempre ao teclado entre um gesto e outro. */
  private proxima(): Acao {
    if (this.acao !== 'digitar' || this.calmo()) return 'digitar';
    const sorte = this.sortear();
    return sorte < 0.5 ? 'mouse' : sorte < 0.65 ? 'cocar' : sorte < 0.8 ? 'pensar' : 'digitar';
  }
}

const ciclo = (acao: Acao): number => ACOES[acao].reduce((total, [, ms]) => total + ms, 0);
