import { semanaAtual, type CausaFalencia } from '../regras/relogio';
import { formatarDinheiro, restante, type Partida } from '../regras/partida';
import { Janela } from './janela';
import { aoAcionar, focar } from './pecas';
import './hud-falencia.css';

const MODELO = `
  <section class="painel quadro falencia" role="dialog" aria-modal="true" aria-labelledby="titulo-falencia">
    <header><h2 id="titulo-falencia" tabindex="-1">Falência</h2></header>
    <div class="meio rola">
      <p></p>
      <dl>
        <dt>Semanas jogadas</dt><dd class="semanas"></dd>
        <dt>Dívida paga</dt><dd class="pago"></dd>
        <dt>Faltou pagar</dt><dd class="faltou"></dd>
        <dt>Saldo final</dt><dd class="saldo"></dd>
        <dt>Computadores</dt><dd class="computadores"></dd>
      </dl>
    </div>
    <footer><button class="botao primario" type="button">Nova partida</button></footer>
  </section>`;

const TEXTO: Record<CausaFalencia, string> = {
  prazo: 'O prazo extra acabou com a dívida em aberto. Sua empresa fechou as portas.',
  'automatico-sem-saldo':
    'Faltou saldo para o pagamento automático. O prazo acabou e sua empresa fechou as portas.',
  recusou: 'A dívida não foi paga. Sua empresa fechou as portas.',
};

/** Resumo do fim da partida. Só sai daqui quem começa outra. */
export class HudFalencia {
  private novaPartida: () => void = () => {};
  readonly janela: Janela;

  constructor(raiz: HTMLElement) {
    this.janela = new Janela(raiz, MODELO, () => {});
    aoAcionar(this.janela.achar('footer button'), () => this.novaPartida());
  }

  ligar(novaPartida: () => void): void {
    this.novaPartida = novaPartida;
    this.janela.alternar(false);
  }

  mostrar(partida: Partida, causa: CausaFalencia): void {
    const { divida, dinheiro, objetos } = partida;
    const { janela } = this;
    janela.escrever('p', TEXTO[causa]);
    janela.escrever('.semanas', String(semanaAtual(partida)));
    janela.escrever('.pago', `${formatarDinheiro(divida.pago)} de ${formatarDinheiro(divida.total)}`);
    janela.escrever('.faltou', formatarDinheiro(restante(divida)));
    janela.escrever('.saldo', formatarDinheiro(dinheiro));
    janela.escrever('.computadores', String(objetos.filter((o) => o.tipo === 'kit-basico').length));
    janela.alternar(true);
    janela.rolarAoTopo();
    focar(janela.achar('h2')); // e não o botão, para um Enter de reflexo não pular o resumo
  }
}
