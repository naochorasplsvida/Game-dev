import type { Objeto } from '../regras/construcao';
import type { Retangulo } from '../regras/geometria';
import { nomeDe } from './textos';
import './botoes-moveis.css';

/** Um botão invisível sobre cada móvel, para escolher com Tab e Enter. */
export class BotoesMoveis {
  private readonly elemento = document.createElement('div');
  private aoEscolher: (id: number) => void = () => {};

  constructor(raiz: HTMLElement) {
    this.elemento.className = 'moveis';
    raiz.append(this.elemento);
  }

  ligar(aoEscolher: (id: number) => void): void {
    this.aoEscolher = aoEscolher;
  }

  listar(objetos: readonly Objeto[], desativar: boolean): void {
    for (const botao of [...this.elemento.children]) {
      if (!objetos.some((o) => String(o.id) === (botao as HTMLElement).dataset.id)) botao.remove();
    }
    for (const o of objetos) {
      const botao = this.botao(o.id) ?? this.criar(o);
      botao.disabled = desativar;
    }
  }

  /** Chamar a cada quadro, com as áreas dos móveis na tela em pixels CSS. */
  posicionar(moveis: readonly { id: number; area: Retangulo }[]): void {
    for (const { id, area } of moveis) {
      const botao = this.botao(id);
      if (!botao) continue;
      botao.style.translate = `${Math.round(area.x)}px ${Math.round(area.y)}px`;
      botao.style.width = `${Math.round(area.largura)}px`;
      botao.style.height = `${Math.round(area.altura)}px`;
    }
  }

  botao(id: number): HTMLButtonElement | null {
    return this.elemento.querySelector(`[data-id="${id}"]`);
  }

  private criar(o: Objeto): HTMLButtonElement {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'movel';
    botao.dataset.id = String(o.id);
    botao.setAttribute('aria-label', nomeDe(o));
    botao.addEventListener('click', () => this.aoEscolher(o.id));
    this.elemento.append(botao);
    return botao;
  }
}
