import type { Objeto, Rotacao, Validade } from '../regras/construcao';
import type { EstadoConstrucao } from '../regras/modo-construcao';
import { formatarDinheiro } from '../regras/partida';
import type { Anuncio } from './anuncio';
import type { Aviso } from './aviso';
import type { BotoesMoveis } from './botoes-moveis';
import type { HudContextual } from './hud-contextual';
import { ALERTA, CERTO, FECHAR, aoAcionar, focar, icone, nomeDe } from './pecas';
import './hud-construcao.css';

const ICONES = {
  martelo: icone('<path d="M13.5 9.5 5 18a2.1 2.1 0 0 0 3 3l8.5-8.5"/><path d="M9 6.5 12.5 3h3L21 8.5 17 12.5z"/>'),
  mover: icone('<path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>'),
  girar: icone('<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4L20 9.2"/><path d="M20 4v5.2h-5.2"/>'),
};

const BOTAO = `
  <button class="painel botao construir" type="button">
    ${ICONES.martelo}${FECHAR}<span aria-hidden="true">Sair</span>
  </button>`;

const MODELO = `
  <section class="painel canto" tabindex="-1" hidden>
    <div class="instrucao"><h2></h2><p></p></div>
    <p class="situacao" id="situacao">${ICONES.mover}${CERTO}${ALERTA}<span></span></p>
    <div class="acoes">
      <button class="botao" type="button" data-acao="girar" title="Girar (R)">${ICONES.girar}Girar</button>
      <button class="botao" type="button" data-acao="cancelar" title="Cancelar (Esc)">${FECHAR}Cancelar</button>
      <button class="botao primario" type="button" data-acao="confirmar" title="Confirmar (Enter)"
        aria-describedby="situacao">${CERTO}Confirmar</button>
      <button class="botao" type="button" data-acao="desistir">Desistir da compra</button>
    </div>
    <div class="pergunta" hidden>
      <h2>Desistir da compra?</h2>
      <p></p>
      <div>
        <button class="botao primario" type="button" data-acao="continuar">Continuar</button>
        <button class="botao" type="button" data-acao="desistir">Desistir</button>
      </div>
    </div>
  </section>`;

const SITUACAO: Record<Validade, string> = {
  valido: 'Pode ficar aqui',
  fora: 'Fora da garagem',
  ocupado: 'Ocupado por outro móvel',
  'no-carro': 'O carro ocupa este lugar',
  'sem-acesso': 'Sem acesso ao computador',
  'bloqueia-outro': 'Bloqueia outro computador',
  'bloqueia-passagem': 'Bloqueia a passagem',
};

const FRENTE: Record<Rotacao, string> = {
  sul: 'baixo', oeste: 'a esquerda', norte: 'cima', leste: 'a direita',
};

const DURACAO_AVISO = 2000;
const ESPERA_MOVENDO = 300;

export interface AcoesConstrucao {
  alternar(): void;
  mover(): void;
  voltar(): void;
  girar(): void;
  confirmar(): void;
  /** Desfaz a compra que está sendo posta no lugar. */
  desistir(): void;
  /** Fecha a pergunta e volta a pôr a compra no lugar. */
  continuar(): void;
}

/** Como terminou a colocação de uma compra. */
export interface FimDaCompra {
  /** Nulo se o jogador desistiu. */
  colocado: Objeto | null;
  devolvido: number;
  saldo: number;
}

/** Botão Construir, painel de canto e HUD ao lado do móvel. Só mostra o estado e repassa ações. */
export class HudConstrucao {
  private acoes: AcoesConstrucao | null = null;
  private readonly botao: HTMLButtonElement;
  private readonly canto: HTMLElement;
  private estado: EstadoConstrucao = { tipo: 'normal' };
  private esperaAviso = 0;
  /** Onde a compra apareceu. Até ela sair dali, a situação ensina a movê-la. */
  private sugerido: Objeto | null = null;
  private perguntando = false;

  constructor(
    private readonly raiz: HTMLElement,
    private readonly contextual: HudContextual,
    private readonly moveis: BotoesMoveis,
    private readonly anuncio: Anuncio,
    private readonly aviso: Aviso,
  ) {
    this.achar('.camera').insertAdjacentHTML('beforebegin', BOTAO);
    raiz.insertAdjacentHTML('beforeend', MODELO);
    this.botao = this.achar('.construir');
    this.canto = this.achar('.canto');

    aoAcionar(this.botao, () => this.acoes?.alternar(), true); // o segundo toque desfaria o primeiro
    aoAcionar(this.achar('[data-acao=girar]'), () => this.acoes?.girar());
    aoAcionar(this.achar('[data-acao=cancelar]'), () => this.acoes?.voltar());
    aoAcionar(this.achar('[data-acao=confirmar]'), () => this.acoes?.confirmar());
    aoAcionar(this.achar('[data-acao=continuar]'), () => this.acoes?.continuar());
    for (const botao of this.canto.querySelectorAll<HTMLElement>('[data-acao=desistir]')) {
      aoAcionar(botao, () => this.acoes?.desistir());
    }
    // Depois de um clique de mouse ou toque, Enter volta a confirmar o movimento em vez de
    // repetir o botão. O clique feito pelo teclado tem `detail` zero e deixa o foco onde está.
    raiz.addEventListener('click', (e) => {
      if (e.detail > 0 && this.estado.tipo === 'movendo' && !this.perguntando) focar(this.canto);
    });
  }

  ligar(acoes: AcoesConstrucao): void {
    this.acoes = acoes;
  }

  mostrar(estado: EstadoConstrucao, antes: EstadoConstrucao, objetos: readonly Objeto[]): void {
    this.estado = estado;
    window.clearTimeout(this.esperaAviso);
    const ativo = estado.tipo !== 'normal';
    const movendo = estado.tipo === 'movendo';
    const colocando = movendo && !estado.objeto;
    this.raiz.classList.toggle('construindo', ativo);
    this.raiz.classList.toggle('movendo', movendo);
    this.raiz.classList.toggle('colocando', colocando);
    this.perguntar(null);
    this.botao.setAttribute('aria-label', ativo ? 'Sair da construção' : 'Construir');
    this.botao.title = ativo ? 'Sair da construção (B)' : 'Construir (B)';
    this.canto.hidden = !ativo;
    this.canto.classList.toggle('movendo', movendo);
    this.moveis.listar(objetos, movendo);
    if (estado.tipo !== 'selecionado') this.contextual.fechar();

    if (estado.tipo === 'construcao') {
      this.instruir('Construção', objetos.length > 0
        ? instrucao('Clique em um móvel para mudá-lo de lugar.', 'Toque em um móvel para mudá-lo de lugar.')
        : 'Nenhum móvel ainda. Compre um na loja.');
    } else if (estado.tipo === 'selecionado') {
      this.instruir(nomeDe(estado.objeto),
        instrucao('Clique em Mover para mudar de lugar.', 'Toque em Mover para mudar de lugar.'));
      this.contextual.abrir({
        nome: 'Móvel selecionado',
        aoCancelar: () => this.acoes?.voltar(),
        botoes: [
          { texto: 'Mover', icone: ICONES.mover, primario: true, acao: () => this.acoes?.mover() },
          { texto: 'Fechar', icone: FECHAR, acao: () => this.acoes?.voltar() },
        ],
      });
    }
    if (movendo) {
      this.canto.setAttribute('role', 'application');
      this.canto.setAttribute('aria-label', 'Posicionar móvel');
      this.mostrarSituacao(estado);
    } else {
      this.canto.removeAttribute('role');
      this.canto.removeAttribute('aria-label');
    }
    this.reagir(antes, objetos);
  }

  /** Uma compra acabou de aparecer na garagem, à espera do lugar. */
  comecarCompra(previa: Objeto, saldo: number): void {
    this.sugerido = previa;
    if (this.estado.tipo === 'movendo') this.mostrarSituacao(this.estado);
    focar(this.canto);
    this.anuncio.dizer(
      `Compra feita. Saldo: ${formatarDinheiro(saldo)}. Escolha o lugar do ${nomeDe(previa)}.`,
    );
  }

  /** Mostra ou fecha a pergunta "Desistir da compra?". `devolver` é o valor que volta. */
  perguntar(devolver: number | null): void {
    const abrir = devolver !== null;
    if (abrir === this.perguntando) return;
    this.perguntando = abrir;
    this.canto.classList.toggle('perguntando', abrir);
    const pergunta = this.achar<HTMLElement>('.pergunta');
    pergunta.hidden = !abrir;
    if (!abrir) return;
    pergunta.querySelector('p')!.textContent = `Você recebe ${formatarDinheiro(devolver)} de volta.`;
    this.canto.setAttribute('role', 'group');
    this.canto.setAttribute('aria-label', 'Desistir da compra?');
    focar(this.achar('[data-acao=continuar]'));
  }

  /** O jogador preferiu continuar a pôr a compra no lugar. */
  retomar(): void {
    this.perguntar(null);
    this.canto.setAttribute('role', 'application');
    this.canto.setAttribute('aria-label', 'Posicionar móvel');
    focar(this.canto);
  }

  terminarCompra({ colocado, devolvido, saldo }: FimDaCompra, objetos: readonly Objeto[]): void {
    this.sugerido = null;
    const texto = colocado ? 'Móvel posicionado.' : `Compra desfeita. ${formatarDinheiro(devolvido)} devolvidos.`;
    if (this.estado.tipo === 'normal') this.aviso.mostrar(texto);
    else this.instruirPorUmTempo(texto, objetos);
    focar(colocado ? this.moveis.botao(colocado.id) : this.achar('.abrir-menu'));
    this.anuncio.dizer(colocado ? texto : `Compra desfeita. Saldo: ${formatarDinheiro(saldo)}.`);
  }

  /** O jogador tentou confirmar em um lugar inválido. */
  recusar(): void {
    const situacao = this.achar('.situacao');
    situacao.classList.remove('recusado');
    void situacao.offsetWidth; // reinicia o destaque se ele ainda estiver aceso
    situacao.classList.add('recusado');
    this.anuncio.dizer(`${situacao.textContent!.trim()}.`);
  }

  /** Foco e avisos de cada mudança de estado. */
  private reagir(antes: EstadoConstrucao, objetos: readonly Objeto[]): void {
    const { estado } = this;
    if (antes.tipo === 'movendo' && !antes.objeto && estado.tipo !== 'movendo') return; // ver `terminarCompra`
    if (estado.tipo === 'normal') {
      if (antes.tipo === 'normal') return;
      focar(this.botao);
      this.anuncio.dizer(`${antes.tipo === 'movendo' ? 'Movimento cancelado. ' : ''}Construção desligada.`);
    } else if (estado.tipo === 'construcao') {
      if (antes.tipo === 'normal') {
        focar(this.botao);
        const n = objetos.length;
        this.anuncio.dizer(`Construção ligada. ${n} ${n === 1 ? 'móvel' : 'móveis'} na garagem.`);
      } else if (antes.tipo !== 'construcao') {
        focar(this.moveis.botao(antes.tipo === 'movendo' ? antes.previa.id : antes.objeto.id));
        if (antes.tipo === 'movendo') {
          this.instruirPorUmTempo('Móvel posicionado.', objetos);
          this.anuncio.dizer('Móvel posicionado.');
        }
      }
    } else if (estado.tipo === 'selecionado') {
      this.contextual.focar();
      this.anuncio.dizer(antes.tipo === 'movendo'
        ? 'Movimento cancelado. O móvel voltou ao lugar.'
        : `${this.moveis.nome(estado.objeto.id)} selecionado.`);
    } else if (antes.tipo !== 'movendo') {
      if (!estado.objeto) return; // ver `comecarCompra`
      focar(this.canto);
      this.anuncio.dizer(`Movendo ${this.moveis.nome(estado.objeto.id)}.`);
    } else {
      const { coluna, linha, rotacao } = estado.previa;
      const mudanca = rotacao === antes.previa.rotacao
        ? `Coluna ${coluna + 1}, linha ${linha + 1}`
        : `Frente para ${FRENTE[rotacao]}`;
      this.anuncio.dizer(`${mudanca}. ${textoDa(estado)}.`, ESPERA_MOVENDO);
    }
  }

  /** Um recado no painel de canto, que depois volta à instrução. */
  private instruirPorUmTempo(texto: string, objetos: readonly Objeto[]): void {
    window.clearTimeout(this.esperaAviso);
    this.instruir('Construção', texto);
    const { estado } = this;
    this.esperaAviso = window.setTimeout(() => {
      if (this.estado === estado) this.mostrar(estado, estado, objetos);
    }, DURACAO_AVISO);
  }

  private instruir(titulo: string, html: string): void {
    this.achar('.instrucao h2').textContent = titulo;
    this.achar('.instrucao p').innerHTML = html;
  }

  private mostrarSituacao(estado: Extract<EstadoConstrucao, { tipo: 'movendo' }>): void {
    const situacao = this.achar('.situacao');
    const valida = estado.validade === 'valido';
    const inicio = valida && estado.previa === this.sugerido;
    situacao.classList.toggle('inicio', inicio);
    situacao.classList.toggle('invalida', !valida);
    situacao.classList.remove('recusado');
    this.achar('.situacao span').innerHTML = inicio
      ? instrucao('Arraste ou use as setas', 'Arraste para escolher o lugar')
      : textoDa(estado);
    this.achar('[data-acao=confirmar]').setAttribute('aria-disabled', String(!valida));
  }

  private achar<T extends HTMLElement = HTMLButtonElement>(seletor: string): T {
    return this.raiz.querySelector<T>(seletor)!;
  }
}

const textoDa = ({ validade, semLugar }: Extract<EstadoConstrucao, { tipo: 'movendo' }>): string =>
  semLugar && validade !== 'valido' ? 'Não cabe na garagem' : SITUACAO[validade];

const instrucao = (teclado: string, toque: string): string =>
  `<span class="so-teclado">${teclado}</span><span class="so-toque">${toque}</span>`;
