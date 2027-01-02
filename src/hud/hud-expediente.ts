import { TRABALHOS } from '../regras/catalogo-trabalhos';
import type { Tela } from '../regras/camera';
import { limitar, type Retangulo } from '../regras/geometria';
import { formatarDuracao, formatarPrazo } from '../regras/tempo';
import type { Andamento } from '../regras/trabalhos';
import type { Anuncio } from './anuncio';
import { ALERTA, aoAcionar, focar, icone } from './pecas';
import './hud-expediente.css';

const PAUSA = icone('<path d="M8.5 6v12M15.5 6v12"/>');
const LEVANTAR = icone('<path d="M12 20V5M6 11l6-6 6 6"/>');

/** Atrás de toda a HUD: só acompanha o computador e não recebe toques. */
const PROGRESSO = `
  <div class="painel progresso" aria-hidden="true" hidden>${PAUSA}<i></i><span></span></div>`;
const PAINEL = `
  <section class="painel expediente" aria-label="Trabalho em andamento" hidden>
    <h2></h2>
    <p>Falta: <span class="resta"></span></p>
    <p>Prazo: <span class="prazo"></span></p>
    <p class="sem-tempo">${ALERTA}Não vai dar tempo</p>
    <button class="botao" type="button" title="Levantar (Esc)">${LEVANTAR}Levantar</button>
  </section>`;

/** Distância do computador e das bordas laterais da tela, em pixels CSS. */
const AFASTAMENTO = 4;
const BORDA = 12;

/** Painel de quem está trabalhando e progresso acima do computador. Só mostra o estado e repassa ações. */
export class HudExpediente {
  private aoLevantar: () => void = () => {};
  private readonly painel: HTMLElement;
  private readonly progresso: HTMLElement;
  private readonly botao: HTMLButtonElement;

  constructor(private readonly raiz: HTMLElement, private readonly anuncio: Anuncio) {
    raiz.insertAdjacentHTML('afterbegin', PROGRESSO);
    raiz.insertAdjacentHTML('beforeend', PAINEL);
    this.progresso = raiz.querySelector('.progresso')!;
    this.painel = raiz.querySelector('.expediente')!;
    this.botao = this.painel.querySelector('button')!;
    aoAcionar(this.botao, () => this.aoLevantar());
  }

  /** Também limpa o que a cena anterior deixou. */
  ligar(aoLevantar: () => void): void {
    this.aoLevantar = aoLevantar;
    this.mostrar(null);
    this.posicionar(null, { largura: 0, altura: 0 });
  }

  /** Chamar a cada quadro. Nulo sem trabalho aceito. */
  mostrar(andamento: Andamento | null): void {
    const trabalhando = andamento?.trabalhando ?? false;
    this.raiz.classList.toggle('trabalhando', trabalhando);
    this.painel.hidden = !trabalhando;
    if (!andamento) return;
    const { trabalho, pronto, falta, prazo, daTempo } = andamento;
    this.progresso.classList.toggle('em-pausa', !trabalhando);
    this.progresso.style.setProperty('--pronto', `${pronto}%`);
    escrever(this.progresso.querySelector('span')!, `${pronto}%`);
    escrever(this.painel.querySelector('h2')!, TRABALHOS[trabalho].nome);
    escrever(this.painel.querySelector('.resta')!, formatarDuracao(falta));
    escrever(this.painel.querySelector('.prazo')!, formatarPrazo(prazo));
    this.painel.classList.toggle('atrasado', !daTempo);
  }

  /**
   * Centraliza o progresso acima do computador, na tela em pixels CSS, e devolve
   * onde ele ficou. Some com o computador fora da tela, ou nulo.
   */
  posicionar(computador: Retangulo | null, tela: Tela): Retangulo | null {
    const visivel = computador !== null
      && computador.x < tela.largura && computador.x + computador.largura > 0
      && computador.y < tela.altura && computador.y + computador.altura > 0;
    this.progresso.hidden = !visivel;
    if (!visivel) return null;
    const { offsetWidth: largura, offsetHeight: altura } = this.progresso;
    const x = limitar(computador.x + (computador.largura - largura) / 2, BORDA, tela.largura - BORDA - largura);
    const y = computador.y - AFASTAMENTO - altura;
    this.progresso.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
    return { x, y, largura, altura };
  }

  sentou(): void {
    const ativo = document.activeElement;
    // O jogador pode ter levado o foco para outro botão durante a caminhada.
    if (ativo === document.body || ativo?.matches('.movel')) focar(this.botao);
    this.anuncio.dizer('Trabalhando.');
  }

  /** `alvo` recebe o foco, se ele estava aqui. `emPausa` é falso se o trabalho acabou. */
  levantou(alvo: HTMLElement | null, emPausa: boolean): void {
    if (this.painel.contains(document.activeElement)) {
      if (alvo) focar(alvo);
      else (document.activeElement as HTMLElement).blur();
    }
    if (emPausa) this.anuncio.dizer('Trabalho em pausa.');
  }
}

/** Só se mudou: é chamado a cada quadro. */
function escrever(parte: Element, texto: string): void {
  if (parte.textContent !== texto) parte.textContent = texto;
}
