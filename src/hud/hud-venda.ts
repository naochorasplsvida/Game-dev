import { PRECO_DO_CARRO } from '../regras/carro';
import { formatarDinheiro, type Partida } from '../regras/partida';
import { Janela } from './janela';
import { FECHAR, aoAcionar, deParaHtml, focar } from './pecas';
import './hud-venda.css';

const MODELO = `
  <section class="painel quadro venda" role="dialog" aria-modal="true" aria-labelledby="titulo-venda">
    <header>
      <h2 id="titulo-venda" tabindex="-1">Vender o carro?</h2>
      <button class="botao" type="button" data-acao="fechar" aria-label="Fechar" title="Fechar (Esc)">${FECHAR}</button>
    </header>
    <div class="meio rola">
      <p>A venda não tem volta, e o carro não pode ser comprado de novo. O lugar dele fica livre para móveis.</p>
      <dl>
        <dt>Você recebe</dt><dd class="recebe"></dd>
        <dt>Seu saldo</dt><dd class="saldo"></dd>
      </dl>
    </div>
    <footer>
      <button class="botao" type="button" data-acao="ficar">Ficar com o carro</button>
      <button class="botao primario" type="button" data-acao="vender">Vender</button>
    </footer>
  </section>`;

export interface AcoesVenda {
  ficar(): void;
  vender(): void;
}

/** Confirmação da venda do carro. Só mostra o estado e repassa ações. */
export class HudVenda {
  private acoes: AcoesVenda | null = null;
  readonly janela: Janela;

  constructor(raiz: HTMLElement) {
    const ficar = (): void => this.acoes?.ficar();
    this.janela = new Janela(raiz, MODELO, ficar);
    aoAcionar(this.janela.achar('[data-acao=fechar]'), ficar);
    aoAcionar(this.janela.achar('[data-acao=ficar]'), ficar);
    aoAcionar(this.janela.achar('[data-acao=vender]'), () => this.acoes?.vender());
  }

  ligar(acoes: AcoesVenda): void {
    this.acoes = acoes;
    this.esconder();
  }

  mostrar({ dinheiro }: Partida): void {
    this.janela.escrever('.recebe', formatarDinheiro(PRECO_DO_CARRO));
    this.janela.achar('.saldo').innerHTML = deParaHtml(dinheiro, dinheiro + PRECO_DO_CARRO);
    this.janela.alternar(true);
    this.janela.rolarAoTopo();
    focar(this.janela.achar('h2'));
  }

  esconder(): void {
    this.janela.alternar(false, false);
  }
}
