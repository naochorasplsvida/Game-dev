import { MULTA_PERCENTUAL, SEMANA_FALENCIA, SEMANA_MULTA, maximoParaPagar, multaSobre } from '../regras/divida';
import {
  impedimento, motivoDoValor, type EstadoDivida, type MotivoValor, type Tecla,
} from '../regras/modo-divida';
import { PRODUTOS } from '../regras/loja';
import { formatarDinheiro, restante, type Partida } from '../regras/partida';
import { prazoDaDivida, semanaAtual } from '../regras/relogio';
import type { Anuncio } from './anuncio';
import { Janela, destacar } from './janela';
import { ALERTA, CERTO, FECHAR, INFORMACAO, aoAcionar, aoTeclar, focar, icone } from './pecas';
import './hud-divida.css';

const TROFEU = icone('<path d="M7.5 4h9v6a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 5.5H4.2c0 3 1 4.8 3.7 5M16.5 5.5h3.3c0 3-1 4.8-3.7 5M12 14.5V18M8.5 20.5c0-1.7 1.2-2.5 3.5-2.5s3.5.8 3.5 2.5z"/>');
const SETA = icone('<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>');
const APAGAR = icone('<path d="M9 5.5h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9L3 12z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>');
const TITULO = 'Empréstimos e dívidas';

const TECLAS: readonly Tecla[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'apagar'];
const NOME_DA_TECLA: Partial<Record<Tecla, string>> = { ',': 'Vírgula', apagar: 'Apagar' };
const tecla = (t: Tecla): string => `
  <button class="botao" type="button" data-tecla="${t}"${NOME_DA_TECLA[t] ? ` aria-label="${NOME_DA_TECLA[t]}"` : ''}>${
  t === 'apagar' ? APAGAR : t}</button>`;
/** Botões que somam ao campo, em centavos. */
const SOMAS = [50_00, 100_00];

const MODELO = `
  <section class="painel quadro debito" role="dialog" aria-modal="true" aria-labelledby="titulo-divida">
    <header>
      <h2 id="titulo-divida" tabindex="-1"></h2>
      <button class="botao" type="button" data-acao="fechar" aria-label="Fechar empréstimos e dívidas" title="Fechar (Esc)">${FECHAR}</button>
    </header>
    <div class="meio rola">
      <div data-tela="resumo">
        <div class="falta">
          <p>Falta pagar</p>
          <strong class="restante"></strong>
          <div class="barra"><i></i></div>
          <p class="pago"></p>
        </div>
        <dl>
          <dt>Total</dt><dd class="total"></dd>
          <dt>Prazo</dt><dd class="prazo"></dd>
          <dt>Se vencer</dt><dd class="se-vencer"></dd>
          <dt>Seu saldo</dt><dd class="saldo"></dd>
        </dl>
      </div>
      <div data-tela="valor">
        <label for="valor-divida">Quanto pagar?</label>
        <div class="campo"><span aria-hidden="true">R$</span><input id="valor-divida" type="text" autocomplete="off"
          maxlength="24" aria-label="Quanto pagar, em reais" aria-describedby="linha-valor"></div>
        <p class="linha" id="linha-valor"></p>
        <div class="somas">
          ${SOMAS.map((c) => `<button class="botao" type="button" data-soma="${c}">+ ${formatarDinheiro(c)}</button>`).join('')}
          <button class="botao" type="button" data-acao="maximo">Máximo</button>
        </div>
      </div>
      <div data-tela="confirmando">
        <dl>
          <dt class="tudo">Pagamento</dt><dd class="tudo pagamento"></dd>
          <dt>Seu saldo</dt><dd class="novo-saldo"></dd>
          <dt>Falta pagar</dt><dd class="nova-falta"></dd>
        </dl>
      </div>
      <div data-tela="quitado">${TROFEU}<h3></h3><p></p></div>
    </div>
    <div class="teclas" role="group" aria-label="Teclas de número">${TECLAS.map(tecla).join('')}</div>
    <footer>
      <p class="linha" id="linha-resumo" data-tela="resumo"></p>
      <button class="botao" type="button" data-tela="resumo" data-acao="parte" aria-describedby="linha-resumo">Pagar parte</button>
      <button class="botao" type="button" data-tela="resumo" data-acao="tudo" aria-describedby="linha-resumo">Quitar tudo</button>
      <button class="botao" type="button" data-tela="valor" data-acao="voltar">Voltar</button>
      <button class="botao primario" type="button" data-tela="valor" data-acao="continuar">Continuar</button>
      <button class="botao" type="button" data-tela="confirmando" data-acao="cancelar">Cancelar</button>
      <button class="botao primario" type="button" data-tela="confirmando" data-acao="confirmar">Confirmar</button>
      <button class="botao primario" type="button" data-tela="quitado" data-acao="terminar"></button>
    </footer>
  </section>`;

const PRECO = formatarDinheiro(PRODUTOS['kit-basico'].preco);
const deParaHtml = (antes: number, depois: number): string =>
  `${formatarDinheiro(antes)} <span class="oculto">passa a</span>${SETA} ${formatarDinheiro(depois)}`;

/** Uma linha de informação, de alerta ou de certo, conforme o ícone. */
type Tom = 'informacao' | 'alerta' | 'certo';
const ICONE: Record<Tom, string> = { informacao: INFORMACAO, alerta: ALERTA, certo: CERTO };
type Linha = [tom: Tom, texto: string];

function linhaDoResumo(partida: Partida, pagou: number | null): Linha | null {
  if (pagou !== null) return ['certo', `Pagamento de ${formatarDinheiro(pagou)} feito`];
  switch (impedimento(partida)) {
    case 'sem-saldo': return ['alerta', 'Você não tem saldo para pagar'];
    case 'reserva-total': return ['alerta', `Guarde ${PRECO} para comprar o computador`];
    case 'reserva-parcial':
      return ['informacao', `Sem computador, você pode pagar até ${formatarDinheiro(maximoParaPagar(partida))}`];
    case 'saldo-menor':
      return ['informacao', `Para quitar, faltam ${formatarDinheiro(restante(partida.divida) - partida.dinheiro)}`];
    case null: return null;
  }
}

function linhaDoValor(partida: Partida, motivo: MotivoValor | null): Linha {
  const maximo = formatarDinheiro(maximoParaPagar(partida));
  switch (motivo) {
    case 'valor-invalido': return ['alerta', 'Digite um valor maior que zero'];
    case 'ambiguo': return ['alerta', 'Use vírgula para os centavos, como 300,50'];
    case 'invalido': return ['alerta', 'Digite só números, como 300 ou 300,50'];
    case 'acima-do-saldo': return ['alerta', `Você só tem ${formatarDinheiro(partida.dinheiro)}`];
    case 'acima-do-restante': return ['alerta', `Para quitar, bastam ${formatarDinheiro(restante(partida.divida))}`];
    case 'reserva-do-computador': return ['alerta', `Guarde ${PRECO} para o computador. Pague até ${maximo}`];
    default: return ['informacao', `Você pode pagar até ${maximo}`];
  }
}

export interface AcoesDivida {
  fechar(): void;
  voltar(): void;
  pagarParte(): void;
  quitarTudo(): void;
  escrever(texto: string): void;
  teclar(tecla: Tecla): void;
  somar(centavos: number): void;
  preencherMaximo(): void;
  continuar(): void;
  confirmar(): void;
}

/** Espera do motivo no leitor de tela, para não falar a cada tecla. */
const ESPERA_MOTIVO = 600;

/** Janela "Empréstimos e dívidas". Só mostra o estado e repassa ações. */
export class HudDivida {
  private acoes: AcoesDivida | null = null;
  readonly janela: Janela;
  private readonly campo: HTMLInputElement;

  constructor(raiz: HTMLElement, private readonly anuncio: Anuncio) {
    this.janela = new Janela(raiz, MODELO, () => this.acoes?.voltar());
    this.campo = this.janela.achar('input');
    this.campo.addEventListener('input', () => this.acoes?.escrever(this.campo.value));
    const acionar = (acao: string, fazer: () => void): void => aoAcionar(this.achar(`[data-acao=${acao}]`), fazer);
    acionar('fechar', () => this.acoes?.fechar());
    acionar('terminar', () => this.acoes?.fechar());
    acionar('voltar', () => this.acoes?.voltar());
    acionar('cancelar', () => this.acoes?.voltar());
    acionar('parte', () => this.acoes?.pagarParte());
    acionar('tudo', () => this.acoes?.quitarTudo());
    acionar('continuar', () => this.acoes?.continuar());
    acionar('confirmar', () => this.acoes?.confirmar());
    aoTeclar(this.achar('[data-acao=maximo]'), () => this.acoes?.preencherMaximo());
    for (const c of SOMAS) aoTeclar(this.achar(`[data-soma="${c}"]`), () => this.acoes?.somar(c));
    for (const t of TECLAS) aoTeclar(this.achar(`[data-tecla="${t}"]`), () => this.acoes?.teclar(t));
  }

  ligar(acoes: AcoesDivida): void {
    this.acoes = acoes;
  }

  mostrar(estado: EstadoDivida, antes: EstadoDivida, partida: Partida): void {
    this.janela.alternar(estado.tipo !== 'fechada');
    if (estado.tipo === 'fechada') return;
    const trocou = estado.tipo !== antes.tipo;
    for (const parte of this.achar('.debito').querySelectorAll<HTMLElement>('[data-tela]')) {
      parte.hidden = parte.dataset.tela !== estado.tipo;
    }
    if (estado.tipo === 'resumo') this.mostrarResumo(partida, estado.pagou);
    else if (estado.tipo === 'valor') this.mostrarValor(partida, estado.texto, trocou);
    else if (estado.tipo === 'confirmando') this.mostrarConfirmacao(partida, estado.centavos);
    else this.mostrarQuitada(partida, estado.agora);
    if (estado.tipo !== 'valor') this.achar('.debito').classList.remove('com-teclas');
    if (trocou) this.janela.rolarAoTopo();
    this.janela.medirRolagem();
    if (trocou) this.focarEm(estado, antes);
  }

  /** O jogador acionou um botão bloqueado: a linha diz por quê. */
  recusar(): void {
    const linha = this.achar(this.achar('div[data-tela=valor]').hidden ? '#linha-resumo' : '#linha-valor');
    destacar(linha);
    this.anuncio.dizer(`${linha.textContent}.`);
  }

  /** Depois de somar ou preencher, o valor que ficou no campo. */
  dizerValor(): void {
    this.anuncio.dizer(`R$ ${this.campo.value}.`);
  }

  dizerPagamento(partida: Partida, pagou: number): void {
    const falta = restante(partida.divida);
    this.anuncio.dizer(falta === 0
      ? 'Dívida quitada!'
      : `Pagamento de ${formatarDinheiro(pagou)} feito. Faltam ${formatarDinheiro(falta)}.`);
  }

  private mostrarResumo(partida: Partida, pagou: number | null): void {
    const { divida, dinheiro } = partida;
    const { janela } = this;
    const falta = restante(divida);
    const prazo = prazoDaDivida(partida)!;
    janela.escrever('h2', TITULO);
    janela.escrever('.restante', formatarDinheiro(falta));
    janela.escrever('.pago', `Pago: ${formatarDinheiro(divida.pago)}`);
    this.achar('.barra i').style.width = `${(divida.pago / divida.total) * 100}%`;
    janela.escrever('.total', formatarDinheiro(divida.total)
      + (divida.multa > 0 ? `, com multa de ${formatarDinheiro(divida.multa)}` : ''));
    janela.escrever('.prazo', `Fim da semana ${prazo.semana} `
      + (prazo.faltam > 1 ? `(faltam\u00a0${prazo.faltam}\u00a0semanas)` : '(é\u00a0nesta\u00a0semana)'));
    janela.escrever('.se-vencer', prazo.semana === SEMANA_MULTA
      ? `Multa de ${MULTA_PERCENTUAL}% (${formatarDinheiro(multaSobre(falta))} hoje) e mais `
        + `${SEMANA_FALENCIA - SEMANA_MULTA} semanas de prazo`
      : 'Falência: a partida termina');
    janela.escrever('.saldo', formatarDinheiro(dinheiro));

    this.escreverLinha(this.achar('#linha-resumo'), linhaDoResumo(partida, pagou));
    const podeTudo = impedimento(partida) === null;
    const podeParte = maximoParaPagar(partida) > 0;
    const [parte, tudo] = [this.achar('[data-acao=parte]'), this.achar('[data-acao=tudo]')];
    parte.setAttribute('aria-disabled', String(!podeParte));
    parte.classList.toggle('primario', podeParte && !podeTudo);
    tudo.setAttribute('aria-disabled', String(!podeTudo));
    tudo.classList.toggle('primario', podeTudo);
  }

  private mostrarValor(partida: Partida, texto: string, entrou: boolean): void {
    this.janela.escrever('h2', 'Pagar uma parte');
    if (entrou) {
      // No toque, o teclado do aparelho cobriria o motivo e os botões. Não muda até sair desta tela.
      const comTeclas = document.body.classList.contains('toque');
      this.achar('.debito').classList.toggle('com-teclas', comTeclas);
      this.campo.inputMode = comTeclas ? 'none' : 'decimal';
    }
    if (this.campo.value !== texto) this.campo.value = texto; // o mesmo texto levaria o cursor para o fim
    const motivo = motivoDoValor(partida, texto);
    const linha = linhaDoValor(partida, motivo);
    const alerta = linha[0] === 'alerta';
    this.escreverLinha(this.achar('#linha-valor'), linha);
    this.campo.setAttribute('aria-invalid', String(alerta));
    this.achar('[data-acao=continuar]').setAttribute('aria-disabled', String(motivo !== null));
    if (!entrou) this.anuncio.dizer(alerta ? `${linha[1]}.` : '', ESPERA_MOTIVO);
  }

  private mostrarConfirmacao({ dinheiro, divida }: Partida, centavos: number): void {
    const falta = restante(divida);
    const tudo = centavos === falta;
    this.janela.escrever('h2', tudo ? 'Quitar a dívida?' : `Pagar ${formatarDinheiro(centavos)}?`);
    this.janela.escrever('.pagamento', formatarDinheiro(centavos));
    for (const parte of this.achar('.debito').querySelectorAll<HTMLElement>('.tudo')) parte.hidden = !tudo;
    this.achar('.novo-saldo').innerHTML = deParaHtml(dinheiro, dinheiro - centavos);
    this.achar('.nova-falta').innerHTML = deParaHtml(falta, falta - centavos);
  }

  private mostrarQuitada(partida: Partida, agora: boolean): void {
    const pago = formatarDinheiro(partida.divida.pago);
    this.janela.escrever('h2', TITULO);
    this.janela.escrever('h3', agora ? 'Dívida quitada!' : 'Nenhuma dívida');
    this.janela.escrever('[data-tela=quitado] p', agora
      ? `Você pagou ${pago} e terminou na semana ${semanaAtual(partida)}. Agora tudo o que ganhar é seu.`
      : `Você pagou ${pago} ao todo.`);
    this.janela.escrever('[data-acao=terminar]', agora ? 'Continuar jogando' : 'Fechar');
  }

  private focarEm(estado: EstadoDivida, antes: EstadoDivida): void {
    if (estado.tipo === 'valor') focar(this.campo);
    else if (estado.tipo === 'confirmando') focar(this.achar('[data-acao=confirmar]'));
    else if (estado.tipo === 'quitado' && estado.agora) focar(this.achar('[data-acao=terminar]'));
    else if (estado.tipo === 'resumo' && antes.tipo === 'confirmando' && estado.pagou === null) {
      focar(this.achar('[data-acao=tudo]'));
    } else focar(this.achar('h2'));
  }

  private escreverLinha(elemento: HTMLElement, linha: Linha | null): void {
    elemento.hidden = !linha;
    if (!linha) return;
    const [tom, texto] = linha;
    elemento.dataset.tom = tom;
    elemento.innerHTML = `${ICONE[tom]}<span>${texto}</span>`;
  }

  private achar(seletor: string): HTMLElement {
    return this.janela.achar(seletor);
  }
}
