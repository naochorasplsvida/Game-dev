import '@fontsource/lexend/latin-500.css';
import '@fontsource/lexend/latin-600.css';
import Phaser from 'phaser';
import { Joystick } from './entrada/joystick';
import { Presenca } from './entrada/presenca';
import { Teclado } from './entrada/teclado';
import { CenaGaragem } from './garagem/cena-garagem';
import { Hud } from './hud/hud';
import { desproteger } from './hud/pecas';

const area = document.getElementById('jogo')!;
const raizHud = document.getElementById('hud')!;

// O canvas usa os pixels reais da tela (limitados a 3 por pixel CSS) para a arte ficar nítida.
const densidade = (): number => Math.min(window.devicePixelRatio || 1, 3);
const tamanho = (): [number, number] => [
  Math.max(1, Math.round(area.clientWidth * densidade())),
  Math.max(1, Math.round(area.clientHeight * densidade())),
];

const presenca = new Presenca(); // antes dos outros: uma janela aberta não deixa a tecla chegar a quem vem depois
const hud = new Hud(raizHud);

const cena = new CenaGaragem({
  teclado: new Teclado(),
  joystick: new Joystick(raizHud),
  presenca,
  hud,
  densidade,
});

const [width, height] = tamanho();
const jogo = new Phaser.Game({
  type: Phaser.AUTO,
  parent: area,
  backgroundColor: '#2b2a3d',
  // Pixels nítidos mesmo com zoom fracionado, necessário para enquadrar em qualquer tela.
  render: { smoothPixelArt: true },
  scale: { mode: Phaser.Scale.NONE, width, height, zoom: 1 / densidade() },
  // Sem a suavização do Phaser, que atrasa o relógio do jogo em aparelhos lentos.
  fps: { smoothStep: false },
  loader: { imageLoadType: 'HTMLImageElement' },
  input: { keyboard: false, mouse: false, touch: false },
  audio: { noAudio: true },
  banner: false,
  autoFocus: false, // em página incorporada o navegador bloqueia; o clique do jogador já dá o foco
  scene: cena,
});

new ResizeObserver(() => {
  if (!jogo.isBooted) return;
  // Nesta ordem: com zoom 1, o `resize` do Phaser não muda o tamanho do canvas na página.
  // Quem muda é o `setZoom`, que usa o tamanho do jogo naquele momento.
  jogo.scale.resize(...tamanho());
  jogo.scale.setZoom(1 / densidade());
}).observe(area);

// Acesso ao estado para os testes de navegador; não existe na versão publicada.
if (import.meta.env.DEV) Object.assign(window, { __jogo: { cena, desproteger } });
