import type { Objeto } from '../regras/construcao';
import type { Retangulo } from '../regras/geometria';
import { aoAcionar, nomeLido } from './pecas';
import './botoes-moveis.css';

export const NOME_DO_CARRO = 'Carro antigo';

/** Um botão invisível sobre cada móvel e sobre o carro, para escolher com Tab e Enter. */
export class BotoesMoveis {
  private readonly elemento = document.createElement('div');
  private aoEscolher: (id: number) => void = () => {};
  private aoEscolherCarro: () => void = () => {};
  readonly carro = document.createElement('button');

  constructor(raiz: HTMLElement) {
    this.elemento.className = 'moveis';
    this.carro.type = 'button';
    this.carro.className = 'sobre-carro';
    this.carro.hidden = true;
    this.carro.setAttribute('aria-label', NOME_DO_CARRO);
    aoAcionar(this.carro, () => this.aoEscolherCarro());
    raiz.append(this.elemento, this.carro);
  }

  ligar(aoEscolher: (id: number) => void, aoEscolherCarro: () => void): void {
    this.aoEscolher = aoEscolher;
    this.aoEscolherCarro = aoEscolherCarro;
  }

  listar(objetos: readonly Objeto[], desativar: boolean): void {
    for (const botao of [...this.elemento.children]) {
      if (!objetos.some((o) => String(o.id) === (botao as HTMLElement).dataset.id)) botao.remove();
    }
    for (const o of objetos) {
      const botao = this.botao(o.id) ?? this.criar(o);
      botao.disabled = desativar;
      botao.setAttribute('aria-label', nomeLido(o, objetos));
    }
  }

  /** Chamar a cada quadro, com as áreas na tela em pixels CSS. Nulo se o carro não pode ser escolhido. */
  posicionar(moveis: readonly { id: number; area: Retangulo }[], carro: Retangulo | null): void {
    for (const { id, area } of moveis) this.sobrepor(this.botao(id), area);
    this.carro.hidden = carro === null;
    if (carro) this.sobrepor(this.carro, carro);
  }

  private sobrepor(botao: HTMLElement | null, area: Retangulo): void {
    if (!botao) return;
    botao.style.translate = `${Math.round(area.x)}px ${Math.round(area.y)}px`;
    botao.style.width = `${Math.round(area.largura)}px`;
    botao.style.height = `${Math.round(area.altura)}px`;
  }

  /** O nome que o leitor de tela lê, diferente para cada móvel. */
  nome(id: number): string {
    return this.botao(id)?.getAttribute('aria-label') ?? '';
  }

  botao(id: number): HTMLButtonElement | null {
    return this.elemento.querySelector(`[data-id="${id}"]`);
  }

  private criar(o: Objeto): HTMLButtonElement {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'movel';
    botao.dataset.id = String(o.id);
    aoAcionar(botao, () => this.aoEscolher(o.id));
    this.elemento.append(botao);
    return botao;
  }
}
