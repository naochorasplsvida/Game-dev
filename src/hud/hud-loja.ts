import kitBasico from '../assets/kit-basico.png';
import { CATALOGO, type TipoObjeto } from '../regras/construcao';
import { ESTOQUE_MAXIMO, PRODUTOS, recusaDe, type Produto, type Recusa } from '../regras/loja';
import { LISTA, type EstadoLoja } from '../regras/modo-loja';
import { formatarDinheiro, type Partida } from '../regras/partida';
import { semanaDaReposicao } from '../regras/relogio';
import type { Anuncio } from './anuncio';
import { Janela, destacar, escreverLinha } from './janela';
import { ALERTA, CERTO, FECHAR, aoAcionar, focar } from './pecas';
import './hud-loja.css';

const CATEGORIAS: Record<Produto['categoria'], string> = { computadores: 'Computadores' };
const ARTE: Record<TipoObjeto, string> = { 'kit-basico': kitBasico };

const item = (tipo: TipoObjeto): string => `
  <button class="item" type="button" data-tipo="${tipo}">
    <span class="miniatura"><i style="background-image: url(${ARTE[tipo]})"></i>${CERTO}</span>
    <span><strong>${CATALOGO[tipo].nome}</strong><span class="valor"></span></span>
  </button>`;

const lista = (): string =>
  (Object.keys(CATEGORIAS) as Produto['categoria'][])
    .map((categoria) => [categoria, LISTA.filter((t) => PRODUTOS[t].categoria === categoria)] as const)
    .filter(([, tipos]) => tipos.length > 0)
    .map(([categoria, tipos]) => `<h3>${CATEGORIAS[categoria]}</h3>${tipos.map(item).join('')}`)
    .join('');

const MODELO = `
  <section class="painel quadro vitrine" role="dialog" aria-modal="true" aria-labelledby="titulo-loja">
    <header>
      <h2 id="titulo-loja">Loja</h2>
      <p>Saldo: <strong class="saldo"></strong></p>
      <button class="botao" type="button" data-acao="fechar" aria-label="Fechar a loja" title="Fechar (Esc)">${FECHAR}</button>
    </header>
    <div class="meio rola">
      <div class="informacoes rola">
        <div class="previa"><i></i></div>
        <h3 class="nome"></h3>
        <p class="preco"></p>
        <p class="descricao"></p>
        <dl>
          <dt>Estoque</dt><dd class="estoque"></dd>
          <dt>Reposição</dt><dd class="reposicao"></dd>
          <dt>Inclui</dt><dd class="componentes"></dd>
          <dt>Tamanho</dt><dd class="tamanho"></dd>
        </dl>
      </div>
      <div class="lista rola">${lista()}</div>
    </div>
    <footer>
      <p class="motivo" id="motivo-loja"></p>
      <p class="depois" id="depois-loja"></p>
      <button class="botao primario" type="button" data-acao="comprar" aria-describedby="motivo-loja"></button>
      <button class="botao" type="button" data-acao="cancelar">Cancelar</button>
      <button class="botao primario" type="button" data-acao="confirmar" aria-describedby="depois-loja">Confirmar compra</button>
    </footer>
  </section>`;

/** "Mesa, monitor e cadeira". */
function enumerar([primeiro, ...outros]: readonly string[]): string {
  return new Intl.ListFormat('pt-BR').format([primeiro!, ...outros.map((c) => c.toLowerCase())]);
}

const textoDaRecusa = (recusa: Recusa, tipo: TipoObjeto, partida: Partida): string => (recusa === 'sem-estoque'
  ? `Esgotado. Mais unidades na semana ${semanaDaReposicao(partida)}`
  : `Faltam ${formatarDinheiro(PRODUTOS[tipo].preco - partida.dinheiro)}`);

export interface AcoesLoja {
  fechar(): void;
  voltar(): void;
  escolher(tipo: TipoObjeto): void;
  pedir(): void;
  confirmar(): void;
}

/** Janela da loja. Só mostra o estado e repassa ações. */
export class HudLoja {
  private acoes: AcoesLoja | null = null;
  readonly janela: Janela;

  constructor(raiz: HTMLElement, private readonly anuncio: Anuncio) {
    this.janela = new Janela(raiz, MODELO, () => this.acoes?.voltar());
    aoAcionar(this.achar('[data-acao=fechar]'), () => this.acoes?.fechar());
    aoAcionar(this.achar('[data-acao=comprar]'), () => this.acoes?.pedir());
    aoAcionar(this.achar('[data-acao=cancelar]'), () => this.acoes?.voltar());
    aoAcionar(this.achar('[data-acao=confirmar]'), () => this.acoes?.confirmar());
    for (const tipo of LISTA) aoAcionar(this.item(tipo), () => this.acoes?.escolher(tipo));
  }

  ligar(acoes: AcoesLoja): void {
    this.acoes = acoes;
  }

  mostrar(estado: EstadoLoja, antes: EstadoLoja, partida: Partida): void {
    this.janela.alternar(estado.tipo !== 'fechada');
    if (estado.tipo === 'fechada') return;
    this.preencher(estado.produto, partida);
    const confirmando = estado.tipo === 'confirmando';
    const recusa = recusaDe(partida, estado.produto);
    escreverLinha(this.achar('.motivo'), !confirmando && recusa
      ? `${ALERTA}<span>${textoDaRecusa(recusa, estado.produto, partida)}</span>` : null);
    escreverLinha(this.achar('.depois'), confirmando
      ? `Saldo depois da compra: <strong>${formatarDinheiro(partida.dinheiro - PRODUTOS[estado.produto].preco)}</strong>`
      : null);
    this.achar('[data-acao=comprar]').hidden = confirmando;
    this.achar('[data-acao=comprar]').setAttribute('aria-disabled', String(recusa !== null));
    this.achar('[data-acao=cancelar]').hidden = !confirmando;
    this.achar('[data-acao=confirmar]').hidden = !confirmando;

    if (antes.tipo === 'fechada' || antes.produto !== estado.produto) this.janela.rolarAoTopo();
    this.janela.medirRolagem();
    if (confirmando) focar(this.achar('[data-acao=confirmar]'));
    else if (antes.tipo === 'fechada') focar(this.item(estado.produto));
    else if (!this.achar('.lista').contains(document.activeElement)) focar(this.achar('[data-acao=comprar]'));
  }

  /** O jogador tentou comprar sem poder. */
  recusar(): void {
    const motivo = this.achar('.motivo');
    destacar(motivo);
    this.anuncio.dizer(`${motivo.textContent}.`);
  }

  private preencher(tipo: TipoObjeto, partida: Partida): void {
    const { nome, colunas, linhas } = CATALOGO[tipo];
    const { preco, descricao, componentes } = PRODUTOS[tipo];
    const escrever = (seletor: string, texto: string): void => this.janela.escrever(seletor, texto);
    escrever('.saldo', formatarDinheiro(partida.dinheiro));
    escrever('.nome', nome);
    escrever('.preco', formatarDinheiro(preco));
    escrever('.descricao', descricao);
    escrever('.estoque', `${partida.estoque[tipo]} de ${ESTOQUE_MAXIMO}`);
    escrever('.reposicao', `Na semana ${semanaDaReposicao(partida)}`);
    escrever('.componentes', enumerar(componentes));
    escrever('.tamanho', `${colunas} × ${linhas} quadrados do piso`);
    this.achar('.previa i').style.backgroundImage = `url(${ARTE[tipo]})`;

    const comprar = this.achar('[data-acao=comprar]');
    comprar.textContent = `Comprar por ${formatarDinheiro(preco)}`;
    comprar.setAttribute('aria-label', `Comprar ${nome} por ${formatarDinheiro(preco)}`);

    for (const t of LISTA) {
      const botao = this.item(t);
      if (t === tipo) botao.setAttribute('aria-current', 'true');
      else botao.removeAttribute('aria-current');
      botao.querySelector('.valor')!.textContent =
        partida.estoque[t] > 0 ? formatarDinheiro(PRODUTOS[t].preco) : 'Esgotado';
    }
  }

  private item(tipo: TipoObjeto): HTMLElement {
    return this.achar(`[data-tipo="${tipo}"]`);
  }

  private achar(seletor: string): HTMLElement {
    return this.janela.achar(seletor);
  }
}
