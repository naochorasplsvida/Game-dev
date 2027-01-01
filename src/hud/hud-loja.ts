import kitBasico from '../assets/kit-basico.png';
import { CATALOGO, type TipoObjeto } from '../regras/construcao';
import { ESTOQUE_MAXIMO, PRODUTOS, recusaDe, type Produto } from '../regras/loja';
import { LISTA, type EstadoLoja } from '../regras/modo-loja';
import { formatarDinheiro, type Partida } from '../regras/partida';
import { minutosParaRepor } from '../regras/relogio';
import type { Anuncio } from './anuncio';
import { ALERTA, FECHAR, aoAcionar, deveIgnorar, focar, icone } from './pecas';
import './hud-loja.css';

const SACOLA = icone('<path d="M5 8h14l1 12.5H4z"/><path d="M8.5 11V7a3.5 3.5 0 0 1 7 0v4"/>');
const CERTO = icone('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
const CATEGORIAS: Record<Produto['categoria'], string> = { computadores: 'Computadores' };
const ARTE: Record<TipoObjeto, string> = { 'kit-basico': kitBasico };

const BOTAO = `
  <button class="painel botao abrir-loja" type="button" aria-label="Loja" title="Loja (L)">
    ${SACOLA}<span aria-hidden="true">Loja</span>
  </button>`;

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
  <div class="fundo"></div>
  <section class="painel vitrine" role="dialog" aria-modal="true" aria-labelledby="titulo-loja">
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
      <p class="motivo" id="motivo-loja">${ALERTA}<span></span></p>
      <p class="depois" id="depois-loja">Saldo depois da compra: <strong></strong></p>
      <button class="botao primario" type="button" data-acao="comprar" aria-describedby="motivo-loja"></button>
      <button class="botao" type="button" data-acao="cancelar">Cancelar</button>
      <button class="botao primario" type="button" data-acao="confirmar" aria-describedby="depois-loja">Confirmar compra</button>
    </footer>
  </section>`;

const minutos = (partida: Partida): string => `${minutosParaRepor(partida)} min de jogo`;

/** "Mesa, monitor e cadeira". */
function enumerar([primeiro, ...outros]: readonly string[]): string {
  return new Intl.ListFormat('pt-BR').format([primeiro!, ...outros.map((c) => c.toLowerCase())]);
}

export interface AcoesLoja {
  abrir(): void;
  fechar(): void;
  voltar(): void;
  escolher(tipo: TipoObjeto): void;
  pedir(): void;
  confirmar(): void;
}

/** Botão e tela da loja. Só mostra o estado e repassa ações. */
export class HudLoja {
  private acoes: AcoesLoja | null = null;
  private readonly tela = document.createElement('div');

  constructor(
    private readonly raiz: HTMLElement,
    private readonly anuncio: Anuncio,
  ) {
    raiz.querySelector('.ajuda')!.insertAdjacentHTML('afterend', BOTAO);
    this.tela.className = 'loja';
    this.tela.hidden = true;
    this.tela.innerHTML = MODELO;
    raiz.append(this.tela);

    aoAcionar(raiz.querySelector('.abrir-loja')!, () => this.acoes?.abrir());
    aoAcionar(this.achar('.fundo'), () => this.acoes?.voltar());
    aoAcionar(this.achar('[data-acao=fechar]'), () => this.acoes?.fechar());
    aoAcionar(this.achar('[data-acao=comprar]'), () => this.acoes?.pedir());
    aoAcionar(this.achar('[data-acao=cancelar]'), () => this.acoes?.voltar());
    aoAcionar(this.achar('[data-acao=confirmar]'), () => this.acoes?.confirmar());
    for (const tipo of LISTA) aoAcionar(this.item(tipo), () => this.acoes?.escolher(tipo));

    this.tela.addEventListener('mousedown', (e) => {
      if (e.button === 2 && !deveIgnorar(e.timeStamp)) this.acoes?.voltar();
    });
    this.tela.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault(); // a pinça do touchpad ampliaria a página
    }, { passive: false });
    const medida = new ResizeObserver(() => this.medirRolagem());
    for (const area of this.areasQueRolam()) {
      area.addEventListener('scroll', () => this.medirRolagem(), { passive: true });
      medida.observe(area);
    }
  }

  get aberta(): boolean {
    return !this.tela.hidden;
  }

  ligar(acoes: AcoesLoja): void {
    this.acoes = acoes;
  }

  mostrar(estado: EstadoLoja, antes: EstadoLoja, partida: Partida): void {
    const aberta = estado.tipo !== 'fechada';
    this.tela.hidden = !aberta;
    // Com a loja aberta, só ela e os avisos do leitor de tela existem.
    for (const parte of this.raiz.children) {
      if (parte !== this.tela && !parte.classList.contains('anuncio')) parte.toggleAttribute('inert', aberta);
    }
    if (!aberta) {
      if (antes.tipo !== 'fechada') focar(this.raiz.querySelector('.abrir-loja'));
      return;
    }
    this.preencher(estado.produto, partida);
    const confirmando = estado.tipo === 'confirmando';
    const recusa = recusaDe(partida, estado.produto);
    this.achar('.motivo').hidden = confirmando || !recusa;
    this.achar('.depois').hidden = !confirmando;
    this.achar('[data-acao=comprar]').hidden = confirmando;
    this.achar('[data-acao=comprar]').setAttribute('aria-disabled', String(recusa !== null));
    this.achar('[data-acao=cancelar]').hidden = !confirmando;
    this.achar('[data-acao=confirmar]').hidden = !confirmando;

    if (antes.tipo === 'fechada' || antes.produto !== estado.produto) {
      for (const area of this.areasQueRolam()) area.scrollTop = 0;
    }
    this.medirRolagem();
    if (confirmando) focar(this.achar('[data-acao=confirmar]'));
    else if (antes.tipo === 'fechada') focar(this.item(estado.produto));
    else if (!this.achar('.lista').contains(document.activeElement)) focar(this.achar('[data-acao=comprar]'));
  }

  /** O jogador tentou comprar sem poder. */
  recusar(): void {
    const motivo = this.achar('.motivo');
    motivo.classList.remove('recusado');
    void motivo.offsetWidth; // reinicia o destaque se ele ainda estiver aceso
    motivo.classList.add('recusado');
    this.anuncio.dizer(`${motivo.textContent}.`);
  }

  /** Mantém o Tab dentro da loja. */
  prenderFoco(e: KeyboardEvent): void {
    const partes = [...this.tela.querySelectorAll<HTMLElement>('button, [tabindex="0"]')]
      .filter((p) => p.getClientRects().length > 0);
    const [primeira, ultima] = [partes[0]!, partes.at(-1)!];
    const fora = !this.tela.contains(document.activeElement);
    if (fora || document.activeElement === (e.shiftKey ? primeira : ultima)) {
      e.preventDefault();
      focar(e.shiftKey ? ultima : primeira);
    }
  }

  private preencher(tipo: TipoObjeto, partida: Partida): void {
    const { nome, colunas, linhas } = CATALOGO[tipo];
    const { preco, descricao, componentes } = PRODUTOS[tipo];
    const escrever = (seletor: string, texto: string): void => void (this.achar(seletor).textContent = texto);
    escrever('.saldo', formatarDinheiro(partida.dinheiro));
    escrever('.nome', nome);
    escrever('.preco', formatarDinheiro(preco));
    escrever('.descricao', descricao);
    escrever('.estoque', `${partida.estoque[tipo]} de ${ESTOQUE_MAXIMO}`);
    escrever('.reposicao', `Em ${minutos(partida)}`);
    escrever('.componentes', enumerar(componentes));
    escrever('.tamanho', `${colunas} × ${linhas} quadrados do piso`);
    this.achar('.previa i').style.backgroundImage = `url(${ARTE[tipo]})`;

    const recusa = recusaDe(partida, tipo);
    escrever('.motivo span', recusa === 'falida' ? 'Partida encerrada'
      : recusa === 'sem-estoque' ? `Esgotado. Mais unidades em ${minutos(partida)}`
      : `Faltam ${formatarDinheiro(preco - partida.dinheiro)}`);
    escrever('.depois strong', formatarDinheiro(partida.dinheiro - preco));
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

  /** Mostra que há mais conteúdo abaixo e deixa rolar pelo teclado. */
  private medirRolagem(): void {
    for (const area of this.areasQueRolam()) {
      const sobra = area.scrollHeight - area.clientHeight;
      area.classList.toggle('tem-mais', sobra - area.scrollTop > 1);
      if (sobra > 1) area.tabIndex = 0;
      else area.removeAttribute('tabindex');
    }
  }

  private areasQueRolam(): HTMLElement[] {
    return [...this.tela.querySelectorAll<HTMLElement>('.rola')];
  }

  private item(tipo: TipoObjeto): HTMLElement {
    return this.achar(`[data-tipo="${tipo}"]`);
  }

  private achar(seletor: string): HTMLElement {
    return this.tela.querySelector<HTMLElement>(seletor)!;
  }
}
