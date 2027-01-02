import type { ControleCamera } from '../entrada/controle-camera';
import { emCampoDeTexto } from '../entrada/teclado';
import type { Margens } from '../regras/camera';
import { formatarDinheiro, type Partida } from '../regras/partida';
import type { Acontecimento } from '../regras/relogio';
import type { ContaVencida } from '../regras/trabalhos';
import { Anuncio } from './anuncio';
import { Aviso } from './aviso';
import { BotoesMoveis } from './botoes-moveis';
import { HudAndar } from './hud-andar';
import { HudAvisos } from './hud-avisos';
import { HudConstrucao } from './hud-construcao';
import { HudContextual } from './hud-contextual';
import { HudDivida } from './hud-divida';
import { HudExpediente } from './hud-expediente';
import { HudFalencia } from './hud-falencia';
import { HudLoja } from './hud-loja';
import { HudMenu } from './hud-menu';
import { HudSemana } from './hud-semana';
import { HudTrabalhos } from './hud-trabalhos';
import { HudVenda } from './hud-venda';
import { FECHAR, aoAcionar, focar, icone } from './pecas';
import './hud.css';

const ICONES = {
  dinheiro: icone('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>'),
  mais: icone('<path d="M12 5v14M5 12h14"/>'),
  menos: icone('<path d="M5 12h14"/>'),
  centralizar: icone('<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="2.2"/>'),
};

const TOPO = `
  <div class="topo">
    <div class="painel dinheiro">
      ${ICONES.dinheiro}<span class="oculto">Dinheiro disponível:</span><strong></strong>
    </div>
  </div>`;

const CONTROLES = `
  <section class="painel" id="controles" aria-label="Controles" hidden>
    <header>
      <h2>Controles</h2>
      <button class="botao" type="button" data-acao="fechar-controles" aria-label="Fechar os controles" title="Fechar (Esc)">${FECHAR}</button>
    </header>
    <dl class="so-teclado">
      <dt>Andar</dt><dd>WASD ou setas</dd>
      <dt>Andar até um lugar</dt><dd>Clique no chão</dd>
      <dt>Ir direto</dt><dd>Clique duplo no chão</dd>
      <dt>Parar</dt><dd>Esc ou botão direito</dd>
      <dt>Trabalhar</dt><dd>Clique no computador</dd>
      <dt>Levantar</dt><dd>Esc, WASD ou setas</dd>
      <dt>Mover a câmera</dt><dd>Arraste com o mouse</dd>
      <dt>Zoom</dt><dd>Roda do mouse ou + −</dd>
      <dt>Ver a garagem toda</dt><dd>C</dd>
      <dt>Abrir o menu</dt><dd>M</dd>
      <dt>Abrir a loja</dt><dd>L</dd>
      <dt>Ver a dívida</dt><dd>E</dd>
      <dt>Abrir esta lista</dt><dd>H</dd>
    </dl>
    <dl class="so-toque">
      <dt>Andar</dt><dd>Direcional na tela</dd>
      <dt>Andar até um lugar</dt><dd>Toque no chão</dd>
      <dt>Ir direto</dt><dd>Toque duplo no chão</dd>
      <dt>Parar</dt><dd>Botão Parar</dd>
      <dt>Trabalhar</dt><dd>Toque no computador</dd>
      <dt>Levantar</dt><dd>Botão Levantar</dd>
      <dt>Mover a câmera</dt><dd>Arraste com um dedo</dd>
      <dt>Zoom</dt><dd>Pinça com dois dedos</dd>
      <dt>Ver a garagem toda</dt><dd>Botão de enquadrar</dd>
      <dt>Abrir o menu</dt><dd>Botão com três linhas</dd>
      <dt>Abrir a loja</dt><dd>No menu</dd>
      <dt>Ver a dívida</dt><dd>No menu</dd>
    </dl>
    <h2>Na construção</h2>
    <dl class="so-teclado">
      <dt>Entrar e sair</dt><dd>B</dd>
      <dt>Escolher um móvel</dt><dd>Clique, ou Tab e Enter</dd>
      <dt>Mudar de lugar</dt><dd>Arraste, WASD ou setas</dd>
      <dt>Girar</dt><dd>R</dd>
      <dt>Confirmar</dt><dd>Enter</dd>
      <dt>Cancelar ou voltar</dt><dd>Esc ou botão direito</dd>
    </dl>
    <dl class="so-toque">
      <dt>Entrar e sair</dt><dd>Botão do martelo</dd>
      <dt>Escolher um móvel</dt><dd>Toque nele</dd>
      <dt>Mudar de lugar</dt><dd>Mover e arraste o móvel</dd>
      <dt>Girar</dt><dd>Botão Girar</dd>
    </dl>
  </section>`;

const CAMERA_E_DICAS = `
  <div class="painel camera" role="group" aria-label="Câmera">
    <button class="botao" type="button" data-acao="aproximar" aria-label="Aproximar" title="Aproximar (+)">${ICONES.mais}</button>
    <button class="botao" type="button" data-acao="afastar" aria-label="Afastar" title="Afastar (−)">${ICONES.menos}</button>
    <button class="botao" type="button" data-acao="centralizar" aria-label="Ver a garagem toda" title="Ver a garagem toda (C)">${ICONES.centralizar}</button>
  </div>
  <p class="painel recado dica">
    <span class="so-teclado">Clique no chão ou use WASD para andar</span>
    <span class="so-toque">Toque no chão para andar</span>
  </p>
  <p class="painel recado dica-loja" hidden>Abra o menu e compre um computador na loja</p>
  <p class="painel recado dica-computador" hidden>
    <span class="so-teclado">Clique no computador para trabalhar</span>
    <span class="so-toque">Toque no computador para trabalhar</span>
  </p>
  <p class="painel recado volta" hidden>
    <span class="so-teclado">Clique no jogo para continuar</span>
    <span class="so-toque">Toque no jogo para continuar</span>
  </p>`;

const DURACAO_DESTAQUE = 1000;

/** O que o menu e os avisos abrem. */
export interface AcoesHud {
  abrirLoja(): void;
  abrirDivida(): void;
  abrirTrabalhos(): void;
  abrirConta(conta: ContaVencida): void;
  /** Mostra a última semana do prazo, com a garagem já livre. */
  vencer(): void;
}

/** O que a cena conta à HUD a cada quadro. */
export interface Quadro {
  /** Em segundos. */
  dt: number;
  andando: boolean;
  /** Nada escolhido na garagem, e o personagem não está indo a lugar nenhum nem trabalhando. */
  livre: boolean;
  /** Uma janela grande cobre a garagem. */
  naJanela: boolean;
  pausado: boolean;
  /** O jogador saiu do jogo e ainda não voltou a usá-lo. */
  ausente: boolean;
}

/** Interface em HTML sobre o canvas. Só mostra o estado e repassa ações. */
export class Hud {
  readonly construcao: HudConstrucao;
  readonly andar: HudAndar;
  readonly contextual: HudContextual;
  readonly moveis: BotoesMoveis;
  readonly loja: HudLoja;
  readonly divida: HudDivida;
  readonly falencia: HudFalencia;
  readonly expediente: HudExpediente;
  readonly trabalhos: HudTrabalhos;
  readonly venda: HudVenda;
  private readonly aviso: Aviso;
  private readonly menu: HudMenu;
  private readonly semana: HudSemana;
  private readonly avisos: HudAvisos;
  private readonly anuncio: Anuncio;
  private acoes: AcoesHud | null = null;
  private dinheiro = 0;
  /** Já aceitou um trabalho nesta partida, e não precisa mais da dica. */
  private jaTrabalhou = false;
  private esperaDestaque = 0;
  private camera: ControleCamera | null = null;
  private readonly aproximar: HTMLButtonElement;
  private readonly afastar: HTMLButtonElement;

  constructor(private readonly raiz: HTMLElement) {
    // A ordem em que entram na página é a do Tab.
    raiz.innerHTML = TOPO;
    this.semana = new HudSemana(this.achar('.topo'));
    this.menu = new HudMenu(raiz, {
      loja: () => this.acoes?.abrirLoja(),
      divida: () => this.acoes?.abrirDivida(),
      controles: () => this.alternarControles(true),
    }, () => this.alternarControles(false));
    raiz.insertAdjacentHTML('beforeend', CONTROLES);
    this.anuncio = new Anuncio(raiz);
    const { anuncio } = this;
    this.avisos = new HudAvisos(raiz, anuncio, {
      verDivida: () => this.acoes?.abrirDivida(),
      verTrabalhos: () => this.acoes?.abrirTrabalhos(),
      verConta: (conta) => this.acoes?.abrirConta(conta),
      vencer: () => this.acoes?.vencer(),
    });
    raiz.insertAdjacentHTML('beforeend', CAMERA_E_DICAS);
    this.moveis = new BotoesMoveis(raiz);
    this.contextual = new HudContextual(raiz);
    this.andar = new HudAndar(raiz, this.contextual, this.moveis, anuncio);
    this.aviso = new Aviso(raiz);
    this.construcao = new HudConstrucao(raiz, this.contextual, this.moveis, anuncio, this.aviso);
    this.expediente = new HudExpediente(raiz, anuncio);
    this.loja = new HudLoja(raiz, anuncio);
    this.divida = new HudDivida(raiz, anuncio);
    this.trabalhos = new HudTrabalhos(raiz, anuncio);
    this.venda = new HudVenda(raiz);
    this.falencia = new HudFalencia(raiz);
    this.aproximar = this.achar('[data-acao=aproximar]');
    this.afastar = this.achar('[data-acao=afastar]');
    aoAcionar(this.aproximar, () => {
      if (this.camera?.podeAproximar) this.camera.aproximar();
    });
    aoAcionar(this.afastar, () => {
      if (this.camera?.podeAfastar) this.camera.afastar();
    });
    aoAcionar(this.achar('[data-acao=centralizar]'), () => this.camera?.centralizar());
    aoAcionar(this.achar('[data-acao=fechar-controles]'), () => this.fecharControles());
    window.addEventListener('keydown', (e) => this.atalho(e));
    raiz.addEventListener('contextmenu', (e) => e.preventDefault());

    // Um toque em qualquer momento troca a interface para o modo de toque.
    const usarToque = (sim: boolean): void => void document.body.classList.toggle('toque', sim);
    usarToque(window.matchMedia('(pointer: coarse)').matches);
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') usarToque(true);
      document.body.classList.add('com-ponteiro');
    }, { capture: true });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' || e.key === 'Enter') document.body.classList.remove('com-ponteiro');
    }, { capture: true });
  }

  ligar(acoes: AcoesHud): void {
    this.acoes = acoes;
  }

  /** Outra partida, ou outra cena: nada do que a anterior mostrava vale mais. */
  mostrarPartida(partida: Partida): void {
    this.recolher();
    this.aviso.esconder();
    this.avisos.esvaziar();
    this.menu.avisar(false);
    this.anuncio.dizer('');
    (document.activeElement as HTMLElement | null)?.blur();
    this.jaTrabalhou = false;
    this.escreverDinheiro(partida.dinheiro);
    window.clearTimeout(this.esperaDestaque);
    this.achar('.dinheiro').classList.remove('mudou');
    if (partida.tempo > 0) return;
    this.achar('.dica').classList.remove('sumir', 'na-hora');
    this.avisos.receber({ tipo: 'emprestimo' });
  }

  /** O que as regras contaram. A falência e a quitação têm janelas próprias. */
  contar(acontecimentos: readonly Acontecimento[]): void {
    for (const a of acontecimentos) {
      if (a.tipo === 'nova-semana' || a.tipo === 'ultima-semana' || a.tipo === 'multa') this.avisos.receber(a);
      if (a.tipo === 'trabalho-entregue' || a.tipo === 'prazo-vencido' || a.tipo === 'trabalho-novo') this.avisos.receber(a);
      if (a.tipo === 'multa') this.menu.avisar(true);
    }
  }

  /** Última semana, com o pagamento automático ligado e saldo para ele. */
  avisarAutomatico(partida: Partida): void {
    this.avisos.receberAutomatico(partida);
  }

  /** O jogador viu a situação da dívida, e os avisos sobre ela já cumpriram o papel. */
  dividaVista(): void {
    this.avisos.descartarDivida();
    this.menu.avisar(false);
  }

  /** O vencimento abriu a janela e ainda não foi resolvido: a bolinha fica se o jogador a fechar assim. */
  dividaAdiada(): void {
    this.avisos.descartarDivida();
    this.menu.avisar(true);
  }

  /** O jogador abriu a lista, e o aviso de trabalho novo não tem mais o que dizer. */
  trabalhosVistos(): void {
    this.avisos.descartarTrabalhoNovo();
  }

  /** Recado curto na garagem. `lido` é o do leitor de tela, se for outro. */
  recado(texto: string, lido = texto): void {
    this.aviso.mostrar(texto);
    this.dizer(lido);
  }

  /** Só para o leitor de tela. */
  dizer(texto: string): void {
    this.anuncio.dizer(texto);
  }

  /** Fecha o que é pequeno e fica sobre a garagem: o menu e o painel Controles. */
  recolher(): void {
    this.menu.fechar();
    this.alternarControles(false);
  }

  ligarCamera(camera: ControleCamera): void {
    this.camera = camera;
  }

  /** Espaço que a interface ocupa em volta da garagem, em pixels CSS. */
  margens(largura: number, altura: number): Margens {
    // Em pé, a garagem fica acima do direcional e do botão Construir.
    const joystickEmbaixo = document.body.classList.contains('toque') && altura > largura;
    // Em telas largas a interface cabe nas laterais e a garagem pode usar toda a altura.
    const sobraLateral = (largura - altura * 1.27) / 2;
    if (sobraLateral >= 160) return { topo: 16, base: 16, lados: 12 };
    return { topo: 68, base: joystickEmbaixo ? 218 : 20, lados: 12 };
  }

  /** Chamar a cada quadro. */
  atualizar(partida: Partida, { dt, andando, livre, naJanela, pausado, ausente }: Quadro): void {
    if (partida.dinheiro !== this.dinheiro) this.destacarDinheiro(partida.dinheiro);
    const vazia = partida.objetos.length === 0;
    this.raiz.classList.toggle('garagem-vazia', vazia);
    const dica = this.achar('.dica').classList;
    if (andando) dica.add('sumir');
    const construindo = this.raiz.classList.contains('construindo');
    const ocupado = !livre || this.contextual.aberta || construindo || naJanela;
    if (andando || ocupado) this.aviso.esconder();
    // Nas janelas e na construção o tempo para de qualquer jeito, e voltar não o soltaria.
    const pedirVolta = ausente && !andando && !construindo && !naJanela && !this.aviso.visivel;
    this.achar('.volta').hidden = !pedirVolta;
    this.raiz.classList.toggle('com-volta', pedirVolta);
    const semDica = ocupado || !dica.contains('sumir') || this.aviso.visivel || pedirVolta;
    this.achar('.dica-loja').hidden = !vazia || semDica;
    if (partida.trabalhos.atual) this.jaTrabalhou = true;
    this.achar('.dica-computador').hidden = vazia || this.jaTrabalhou || semDica;
    this.semana.atualizar(partida, pausado);
    this.menu.atualizar(partida);
    const controles = !this.achar('#controles').hidden;
    // Ninguém está lendo enquanto o jogador está fora.
    const ms = ausente ? 0 : dt * 1000;
    this.avisos.atualizar(partida, ms, !construindo && !naJanela && !controles && !this.menu.aberto);
    if (!this.camera) return;
    // `aria-disabled` em vez de `disabled`, que tiraria o foco de quem usa o teclado.
    this.aproximar.setAttribute('aria-disabled', String(!this.camera.podeAproximar));
    this.afastar.setAttribute('aria-disabled', String(!this.camera.podeAfastar));
  }

  private escreverDinheiro(centavos: number): void {
    this.dinheiro = centavos;
    const texto = formatarDinheiro(centavos);
    this.achar('.dinheiro strong').textContent = texto;
    this.achar('.dinheiro').classList.toggle('longo', texto.length > 10);
  }

  private destacarDinheiro(centavos: number): void {
    this.escreverDinheiro(centavos);
    window.clearTimeout(this.esperaDestaque);
    const painel = this.achar('.dinheiro').classList;
    painel.add('mudou');
    this.esperaDestaque = window.setTimeout(() => painel.remove('mudou'), DURACAO_DESTAQUE);
  }

  private achar<T extends HTMLElement = HTMLButtonElement>(seletor: string): T {
    return this.raiz.querySelector<T>(seletor)!;
  }

  private alternarControles(abrir: boolean): void {
    if (abrir) this.menu.fechar();
    this.achar('#controles').hidden = !abrir;
  }

  /** O foco volta ao botão Menu, a não ser que o jogador já esteja em outro lugar. */
  private fecharControles(): void {
    const ativo = document.activeElement;
    const aqui = ativo === document.body || this.achar('#controles').contains(ativo);
    this.alternarControles(false);
    if (aqui) focar(this.achar('.abrir-menu'));
  }

  private atalho(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || emCampoDeTexto(e)) return;
    if (e.key === '+' || e.key === '=') this.camera?.aproximar();
    else if (e.key === '-') this.camera?.afastar();
    else if (e.repeat) {
      // Segurar Enter acionaria de novo o botão, ou o que tomou o lugar dele.
      if (e.key === 'Enter') e.preventDefault();
    }
    else if (e.code === 'KeyC') this.camera?.centralizar();
    else if (e.code === 'KeyM') this.menu.alternar();
    else if (e.code === 'KeyH') {
      if (this.achar('#controles').hidden) this.alternarControles(true);
      else this.fecharControles();
    } else if (e.key === 'Escape' && (this.menu.aberto || !this.achar('#controles').hidden)) {
      e.preventDefault(); // esta tecla já serviu; a garagem continua como está
      if (this.menu.aberto) this.menu.fechar();
      else this.fecharControles();
    }
  }
}
