import Phaser from 'phaser';
import carro from '../assets/carro.png';
import exterior from '../assets/exterior.png';
import ferramentas from '../assets/ferramentas.png';
import janela from '../assets/janela.png';
import kitBasico from '../assets/kit-basico.png';
import mancha from '../assets/mancha.png';
import parede from '../assets/parede.png';
import personagem from '../assets/personagem.png';
import piso from '../assets/piso.png';
import portao from '../assets/portao.png';
import quadroLuz from '../assets/quadro-luz.png';
import sombra from '../assets/sombra.png';
import topo from '../assets/topo.png';
import { ControleCamera, type Cenario, type Gestos } from '../entrada/controle-camera';
import type { Joystick } from '../entrada/joystick';
import type { Presenca } from '../entrada/presenca';
import type { Teclado } from '../entrada/teclado';
import type { Hud } from '../hud/hud';
import { deveIgnorar, protegerTudo } from '../hud/pecas';
import type { Margens } from '../regras/camera';
import { retirarCarro } from '../regras/carro';
import { obstaculosDe } from '../regras/construcao';
import { areaPiso, areaTotal } from '../regras/garagem';
import type { Retangulo, Vetor } from '../regras/geometria';
import { desistirDaCompra } from '../regras/loja';
import { avisoDoVencimento } from '../regras/modo-divida';
import { criarPartida, type Partida } from '../regras/partida';
import { Relogio, type Acontecimento } from '../regras/relogio';
import { sortearSemente } from '../regras/sorteio';
import { Andar } from './andar';
import { CAMADA } from './camadas';
import { DesenhoCarro } from './carro';
import { Construcao } from './construcao';
import { Divida } from './divida';
import { desenharGaragem } from './desenho';
import { Janelas, type JanelaGrande } from './janelas';
import { Loja } from './loja';
import { Moveis, QUADRO_KIT } from './moveis';
import { NaTela } from './na-tela';
import { Personagem, QUADRO } from './personagem';

export interface Dependencias {
  teclado: Teclado;
  joystick: Joystick;
  presenca: Presenca;
  hud: Hud;
  densidade: () => number;
}

/** Maior intervalo simulado de uma vez, após travadas ou troca de aba. */
const DT_MAXIMO = 0.1;

export class CenaGaragem extends Phaser.Scene {
  partida!: Partida;
  personagem!: Personagem;
  camera!: ControleCamera;
  construcao!: Construcao;
  andar!: Andar;
  loja!: Loja;
  divida!: Divida;
  moveis!: Moveis;
  private carro!: DesenhoCarro;
  /** Ainda não há como selecionar o carro: falta a HUD com as opções dele. */
  carroSelecionado = false;
  private janelas!: Janelas;
  private falencia!: JanelaGrande;
  private relogio!: Relogio;
  private naTela!: NaTela;
  private obstaculos: Retangulo[] = [];

  constructor(private readonly deps: Dependencias) {
    super('garagem');
  }

  /** `scene.restart({ partida })` troca de partida; sem dados, a cena continua com a atual. */
  init(dados: { partida?: Partida }): void {
    this.partida = dados.partida ?? this.partida ?? criarPartida(sortearSemente());
    // Uma compra que ficou sem lugar prenderia o dinheiro e bloquearia a loja.
    desistirDaCompra(this.partida);
    this.relogio = new Relogio(this.partida);
  }

  /** Recomeça do zero, sem recarregar a página. */
  novaPartida(): void {
    this.scene.restart({ partida: criarPartida(sortearSemente()) });
  }

  preload(): void {
    const imagens = {
      carro, exterior, ferramentas, janela, mancha, parede, piso, portao, sombra, topo,
      'quadro-luz': quadroLuz,
    };
    for (const [chave, url] of Object.entries(imagens)) this.load.image(chave, url);
    this.load.spritesheet('personagem', personagem, {
      frameWidth: QUADRO.largura,
      frameHeight: QUADRO.altura,
    });
    this.load.spritesheet('kit-basico', kitBasico, {
      frameWidth: QUADRO_KIT.largura,
      frameHeight: QUADRO_KIT.altura,
    });
  }

  create(): void {
    const { garagem } = this.partida;
    const total = areaTotal(garagem);
    const folga = 2000;
    this.add
      .tileSprite(total.x - folga, total.y - folga, total.largura + folga * 2, total.altura + folga * 2, 'exterior')
      .setOrigin(0)
      .setDepth(CAMADA.exterior);

    const textura = this.textures.createCanvas('garagem', total.largura, total.altura)!;
    desenharGaragem(
      textura.getContext(),
      garagem,
      (peca) => this.textures.get(peca).getSourceImage() as HTMLImageElement,
    );
    textura.refresh();
    this.add.image(total.x, total.y, 'garagem').setOrigin(0).setDepth(CAMADA.garagem);

    this.atualizarObstaculos();
    this.personagem = new Personagem(this, this.partida.personagem);

    this.camera = new ControleCamera(this.game.canvas, this.cenario());
    const { hud, teclado, joystick } = this.deps;
    this.moveis = new Moveis(this);
    this.carro = new DesenhoCarro(this);
    this.naTela = new NaTela(
      this, this.partida, this.camera, this.moveis, this.carro, hud.contextual, this.deps.densidade,
    );
    const comum = {
      cena: this,
      partida: this.partida,
      camera: this.camera,
      moveis: this.moveis,
      naTela: this.naTela,
      contextual: hud.contextual,
    };
    this.andar = new Andar({
      ...comum,
      personagem: this.personagem,
      hud: hud.andar,
      comando: () => this.comando(),
    });
    this.construcao = new Construcao({
      ...comum,
      teclado,
      joystick,
      hud: hud.construcao,
      aoEntrar: () => this.andar.interromper(),
      aoConfirmar: () => {
        this.atualizarObstaculos();
        const { x, y } = this.partida.personagem;
        this.personagem.posicao = { x, y };
      },
    });
    this.loja = new Loja({
      partida: this.partida,
      hud: hud.loja,
      aoComprar: () => this.construcao.colocarCompra(),
    });
    this.divida = new Divida({
      partida: this.partida,
      hud: hud.divida,
      aoVer: () => hud.dividaVista(),
      aoAdiar: () => hud.dividaAdiada(),
      aoLigarAutomatico: () => hud.recado('Pagamento automático ligado.'),
      aoAcontecer: (acontecimentos) => this.contar(acontecimentos),
    });
    this.falencia = this.janelaFalencia();
    this.janelas = new Janelas([this.loja, this.divida, this.falencia], {
      podeAbrir: () => this.construcao.modo.estado.tipo !== 'movendo',
      aoAbrir: () => {
        this.andar.interromper();
        this.construcao.desfazerSelecao();
        this.camera.interromper();
        teclado.soltar();
        joystick.soltar();
        hud.recolher();
      },
    });
    hud.ligar({
      abrirLoja: () => this.janelas.abrir(this.loja),
      abrirDivida: () => this.janelas.abrir(this.divida),
      vencer: () => {
        const aviso = avisoDoVencimento(this.partida);
        if (aviso === 'automatico') hud.avisarAutomatico(this.partida);
        else if (aviso) this.janelas.impor(this.divida, () => this.divida.vencer());
      },
    });
    this.camera.gestos = {
      aoTocar: (ponto, toque) => {
        const d = this.deps.densidade();
        if (!deveIgnorar(toque.comeco, { x: ponto.x / d, y: ponto.y / d }, true)) this.gestos.aoTocar?.(ponto, toque);
      },
      aoCancelar: () => {
        if (!deveIgnorar(performance.now())) this.gestos.aoCancelar?.();
      },
      clicavel: (ponto) => this.gestos.clicavel?.(ponto) ?? false,
      capturarArraste: (inicio, comMouse) => this.gestos.capturarArraste?.(inicio, comMouse) ?? null,
    };
    hud.moveis.ligar((id) => this.quemManda.selecionar(id));
    hud.ligarCamera(this.camera);
    hud.mostrarPartida(this.partida);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.aoRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.limpar, this);
    this.aplicarCamera();
  }

  override update(_tempo: number, delta: number): void {
    const { ausente } = this.deps.presenca;
    this.relogio.pausar('segundo-plano', ausente);
    this.relogio.pausar('janela', this.janelas.aberta !== undefined);
    this.relogio.pausar('construcao', this.construcao.modo.ativo);
    this.contar(this.relogio.avancar(delta)); // o tempo real, sem o limite do movimento
    this.exigirResposta();
    const dt = Math.min(delta / 1000, DT_MAXIMO);
    const comando = this.comando();
    const sozinho = this.andar.atualizar(dt, this.obstaculos);
    if (!sozinho) this.personagem.atualizar(comando, dt, this.obstaculos);
    this.partida.personagem = {
      ...this.personagem.posicao,
      direcao: this.personagem.orientacao.atual,
    };
    this.construcao.atualizar(dt);
    this.camera.atualizar(dt);
    this.aplicarCamera();
    this.desenharMarcas(dt);
    this.deps.hud.atualizar(this.partida, {
      dt,
      andando: sozinho || comando.x !== 0 || comando.y !== 0,
      livre: this.andar.modo.estado.tipo === 'livre',
      naJanela: this.janelas.aberta !== undefined,
      pausado: this.relogio.pausado,
      ausente,
    });
  }

  /** O carro sai, e o lugar dele fica livre na hora. */
  retirarCarro(): void {
    if (retirarCarro(this.partida)) this.atualizarObstaculos();
  }

  private atualizarObstaculos(): void {
    this.obstaculos = obstaculosDe(this.partida.garagem, this.partida.objetos);
  }

  /** Mostra o que as regras contaram, no relógio ou em uma resposta do jogador. */
  private contar(acontecimentos: readonly Acontecimento[]): void {
    this.deps.hud.contar(acontecimentos);
    for (const a of acontecimentos) {
      if (a.tipo === 'falencia') {
        this.janelas.impor(this.falencia, () => this.deps.hud.falencia.mostrar(this.partida, a.causa));
      } else if (a.tipo === 'pagamento-automatico') {
        this.janelas.impor(this.divida, () => this.divida.mostrarAutomatico(a.centavos, a.semana));
      }
    }
  }

  /** Pela partida, e não pelo acontecimento: recomeçar a cena não escapa da última chance nem da falência. */
  private exigirResposta(): void {
    if (this.partida.falida && !this.falencia.aberta) this.janelas.impor(this.falencia);
    else if (this.partida.ultimaChance && !this.divida.aberta) {
      this.janelas.impor(this.divida, () => this.divida.vencer());
    }
  }

  /** Só se sai dela com outra partida, então teclas e toques fora do painel não fazem nada. */
  private janelaFalencia(): JanelaGrande {
    const { falencia: hud } = this.deps.hud;
    hud.ligar(() => {
      protegerTudo();
      this.novaPartida();
    });
    return {
      janela: hud.janela,
      atalho: null,
      get aberta() { return hud.janela.aberta; },
      abrir: () => hud.mostrar(this.partida, 'prazo'),
      fechar: () => {},
      voltar: () => {},
    };
  }

  /** Desfaz o que não pertence à cena e sobreviveria ao recomeçar. */
  private limpar(): void {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.aoRedimensionar, this);
    this.construcao.destruir();
    this.janelas.destruir();
    this.andar.destruir();
    this.camera.destruir();
    this.textures.remove('garagem');
  }

  /** Quem recebe os gestos e as escolhas de móvel. */
  private get quemManda(): Construcao | Andar {
    return this.construcao.modo.ativo ? this.construcao : this.andar;
  }

  private get gestos(): Gestos {
    return this.quemManda.gestos;
  }

  /** Marcas, contorno e HUD ao lado do alvo, com a câmera já no lugar. */
  private desenharMarcas(dt: number): void {
    this.construcao.desenhar();
    this.carro.mostrar(this.partida.garagem.carro, this.construcao.modo.estado.tipo === 'movendo');
    this.carro.contornar(this.carroSelecionado, this.naTela.px * 2);
    this.andar.desenhar(dt);
    this.moveis.contornar(this.quemManda.contornado, this.naTela.px * 2);
    this.deps.hud.moveis.posicionar(
      this.partida.objetos.map((o) => ({ id: o.id, area: this.naTela.areaCss(this.moveis.area(o)) })),
    );
  }

  private aoRedimensionar(): void {
    this.camera.redefinir(this.cenario());
  }

  private comando(): Vetor {
    if (this.construcao.modo.ativo) return { x: 0, y: 0 };
    const teclas = this.deps.teclado.direcao();
    return teclas.x !== 0 || teclas.y !== 0 ? teclas : this.deps.joystick.direcao();
  }

  private aplicarCamera(): void {
    const { x, y, zoom } = this.camera.vista;
    this.cameras.main.setZoom(zoom).centerOn(x, y);
  }

  private cenario(): Cenario {
    const densidade = this.deps.densidade();
    const { width: largura, height: altura } = this.scale.gameSize;
    const css: Margens = this.deps.hud.margens(largura / densidade, altura / densidade);
    return {
      total: areaTotal(this.partida.garagem),
      piso: areaPiso(this.partida.garagem),
      tela: { largura, altura },
      margens: {
        topo: css.topo * densidade,
        base: css.base * densidade,
        lados: css.lados * densidade,
      },
      densidade,
    };
  }
}
