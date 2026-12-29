import type { ControleCamera } from '../entrada/controle-camera';
import { emCampoDeTexto } from '../entrada/teclado';
import type { Margens } from '../regras/camera';
import { formatarDinheiro, type Partida } from '../regras/partida';
import { Anuncio } from './anuncio';
import { Aviso } from './aviso';
import { BotoesMoveis } from './botoes-moveis';
import { HudAndar } from './hud-andar';
import { HudConstrucao } from './hud-construcao';
import { HudContextual } from './hud-contextual';
import { HudLoja } from './hud-loja';
import { aoAcionar, icone } from './pecas';
import './hud.css';

const ICONES = {
  dinheiro: icone('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>'),
  mais: icone('<path d="M12 5v14M5 12h14"/>'),
  menos: icone('<path d="M5 12h14"/>'),
  centralizar: icone('<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="2.2"/>'),
  controles: icone('<path d="M9.2 9.2a2.9 2.9 0 1 1 4.2 2.6c-.9.5-1.4 1.1-1.4 2.2"/><path d="M12 17.6v.1"/>'),
};

const MODELO = `
  <div class="painel dinheiro">
    ${ICONES.dinheiro}<span class="oculto">Dinheiro disponível:</span><strong></strong>
  </div>
  <button class="painel botao ajuda" type="button" aria-label="Controles" title="Controles (H)"
    aria-expanded="false" aria-controls="controles">${ICONES.controles}</button>
  <section class="painel" id="controles" aria-label="Controles" hidden>
    <h2>Controles</h2>
    <dl class="so-teclado">
      <dt>Andar</dt><dd>WASD ou setas</dd>
      <dt>Andar até um lugar</dt><dd>Clique no chão ou no móvel</dd>
      <dt>Ir direto</dt><dd>Clique duplo no chão</dd>
      <dt>Parar</dt><dd>Esc ou botão direito</dd>
      <dt>Mover a câmera</dt><dd>Arraste com o mouse</dd>
      <dt>Zoom</dt><dd>Roda do mouse ou + −</dd>
      <dt>Ver a garagem toda</dt><dd>C</dd>
      <dt>Abrir a loja</dt><dd>L</dd>
      <dt>Abrir esta lista</dt><dd>H</dd>
    </dl>
    <dl class="so-toque">
      <dt>Andar</dt><dd>Direcional na tela</dd>
      <dt>Andar até um lugar</dt><dd>Toque no chão ou no móvel</dd>
      <dt>Ir direto</dt><dd>Toque duplo no chão</dd>
      <dt>Parar</dt><dd>Botão Parar</dd>
      <dt>Mover a câmera</dt><dd>Arraste com um dedo</dd>
      <dt>Zoom</dt><dd>Pinça com dois dedos</dd>
      <dt>Ver a garagem toda</dt><dd>Botão de enquadrar</dd>
      <dt>Abrir a loja</dt><dd>Botão da sacola</dd>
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
  </section>
  <div class="painel camera" role="group" aria-label="Câmera">
    <button class="botao" type="button" data-acao="aproximar" aria-label="Aproximar" title="Aproximar (+)">${ICONES.mais}</button>
    <button class="botao" type="button" data-acao="afastar" aria-label="Afastar" title="Afastar (−)">${ICONES.menos}</button>
    <button class="botao" type="button" data-acao="centralizar" aria-label="Ver a garagem toda" title="Ver a garagem toda (C)">${ICONES.centralizar}</button>
  </div>
  <p class="painel recado dica">
    <span class="so-teclado">Clique no chão ou use WASD para andar</span>
    <span class="so-toque">Toque no chão para andar</span>
  </p>
  <p class="painel recado dica-loja" hidden>
    <span class="so-teclado">Compre um computador na loja</span>
    <span class="so-toque">Compre um PC na loja</span>
  </p>`;

const DURACAO_DESTAQUE = 1000;

/** Interface em HTML sobre o canvas. Só mostra o estado e repassa ações. */
export class Hud {
  readonly construcao: HudConstrucao;
  readonly andar: HudAndar;
  readonly contextual: HudContextual;
  readonly moveis: BotoesMoveis;
  readonly loja: HudLoja;
  private readonly aviso: Aviso;
  private dinheiro = 0;
  private esperaDestaque = 0;
  private camera: ControleCamera | null = null;
  private readonly aproximar: HTMLButtonElement;
  private readonly afastar: HTMLButtonElement;

  constructor(private readonly raiz: HTMLElement) {
    raiz.innerHTML = MODELO;
    // A ordem em que entram na página é a do Tab.
    this.moveis = new BotoesMoveis(raiz);
    this.contextual = new HudContextual(raiz);
    const anuncio = new Anuncio(raiz);
    this.andar = new HudAndar(raiz, this.contextual, this.moveis, anuncio);
    this.aviso = new Aviso(raiz);
    this.construcao = new HudConstrucao(raiz, this.contextual, this.moveis, anuncio, this.aviso);
    this.loja = new HudLoja(raiz, anuncio);
    this.aproximar = this.achar('[data-acao=aproximar]');
    this.afastar = this.achar('[data-acao=afastar]');
    aoAcionar(this.aproximar, () => {
      if (this.camera?.podeAproximar) this.camera.aproximar();
    });
    aoAcionar(this.afastar, () => {
      if (this.camera?.podeAfastar) this.camera.afastar();
    });
    aoAcionar(this.achar('[data-acao=centralizar]'), () => this.camera?.centralizar());
    aoAcionar(this.achar('.ajuda'), () => this.alternarControles());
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

  /** Outra partida começou: nada do que a anterior mostrava vale mais. */
  mostrarPartida(partida: Partida): void {
    this.aviso.esconder();
    this.escreverDinheiro(partida.dinheiro);
    window.clearTimeout(this.esperaDestaque);
    this.achar('.dinheiro').classList.remove('mudou');
  }

  fecharControles(): void {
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

  /** Chamar a cada quadro. `livre` é não ter destino escolhido nem estar indo até ele. */
  atualizar(partida: Partida, { andando, livre }: { andando: boolean; livre: boolean }): void {
    if (partida.dinheiro !== this.dinheiro) this.destacarDinheiro(partida.dinheiro);
    const vazia = partida.objetos.length === 0;
    this.raiz.classList.toggle('garagem-vazia', vazia);
    const dica = this.achar('.dica').classList;
    if (andando) dica.add('sumir');
    const ocupado = !livre || this.contextual.aberta || this.raiz.classList.contains('construindo') || this.loja.aberta;
    if (andando || ocupado) this.aviso.esconder();
    this.achar('.dica-loja').hidden = !vazia || ocupado || !dica.contains('sumir') || this.aviso.visivel;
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

  private alternarControles(abrir?: boolean): void {
    const painel = this.achar<HTMLElement>('#controles');
    painel.hidden = !(abrir ?? painel.hidden);
    this.achar('.ajuda').setAttribute('aria-expanded', String(!painel.hidden));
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
    else if (e.code === 'KeyH') this.alternarControles();
    else if (e.key === 'Escape' && !this.achar('#controles').hidden) {
      e.preventDefault(); // esta tecla já serviu; a construção continua como está
      this.alternarControles(false);
    }
  }
}
