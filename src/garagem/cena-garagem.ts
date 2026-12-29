import Phaser from 'phaser';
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
import { ControleCamera, type Cenario } from '../entrada/controle-camera';
import type { Joystick } from '../entrada/joystick';
import type { Teclado } from '../entrada/teclado';
import type { Hud } from '../hud/hud';
import type { Margens } from '../regras/camera';
import { obstaculosDe } from '../regras/construcao';
import { areaPiso, areaTotal } from '../regras/garagem';
import type { Retangulo, Vetor } from '../regras/geometria';
import { criarPartida, type Partida } from '../regras/partida';
import { CAMADA } from './camadas';
import { Construcao } from './construcao';
import { desenharGaragem } from './desenho';
import { QUADRO_KIT } from './moveis';
import { Personagem, QUADRO } from './personagem';

export interface Dependencias {
  teclado: Teclado;
  joystick: Joystick;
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
  private obstaculos: Retangulo[] = [];

  constructor(private readonly deps: Dependencias) {
    super('garagem');
  }

  /** `scene.restart({ partida })` troca de partida; sem dados, a cena continua com a atual. */
  init(dados: { partida?: Partida }): void {
    this.partida = dados.partida ?? this.partida ?? criarPartida();
  }

  preload(): void {
    const imagens = {
      exterior, ferramentas, janela, mancha, parede, piso, portao, sombra, topo,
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

    this.obstaculos = obstaculosDe(garagem, this.partida.objetos);
    this.personagem = new Personagem(this, this.partida.personagem);

    this.camera = new ControleCamera(this.game.canvas, this.cenario());
    this.construcao = new Construcao({
      cena: this,
      partida: this.partida,
      camera: this.camera,
      teclado: this.deps.teclado,
      joystick: this.deps.joystick,
      hud: this.deps.hud.construcao,
      densidade: this.deps.densidade,
      aoConfirmar: () => {
        this.obstaculos = obstaculosDe(this.partida.garagem, this.partida.objetos);
        const { x, y } = this.partida.personagem;
        this.personagem.posicao = { x, y };
      },
    });
    this.deps.hud.ligarCamera(this.camera);
    this.deps.hud.mostrarPartida(this.partida);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.aoRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.limpar, this);
    this.aplicarCamera();
  }

  override update(_tempo: number, delta: number): void {
    const dt = Math.min(delta / 1000, DT_MAXIMO);
    const comando = this.comando();
    this.personagem.atualizar(comando, dt, this.obstaculos);
    this.partida.personagem = {
      ...this.personagem.posicao,
      direcao: this.personagem.orientacao.atual,
    };
    this.construcao.atualizar(dt);
    this.camera.atualizar(dt);
    this.aplicarCamera();
    this.construcao.desenhar();
    this.deps.hud.atualizar(comando.x !== 0 || comando.y !== 0);
  }

  /** Desfaz o que não pertence à cena e sobreviveria ao recomeçar. */
  private limpar(): void {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.aoRedimensionar, this);
    this.construcao.destruir();
    this.camera.destruir();
    this.textures.remove('garagem');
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
