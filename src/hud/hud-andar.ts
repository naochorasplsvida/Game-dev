import type { Objeto } from '../regras/construcao';
import type { Vetor } from '../regras/geometria';
import type { EstadoAndar } from '../regras/modo-andar';
import type { Anuncio } from './anuncio';
import type { BotoesMoveis } from './botoes-moveis';
import type { HudContextual } from './hud-contextual';
import { FECHAR, aoAcionar, focar, icone, vaiSumir } from './pecas';
import './hud-andar.css';

const ICONES = {
  alfinete: icone('<path d="M12 21.5c-4.2-4.4-6.5-8-6.5-11.2a6.5 6.5 0 0 1 13 0c0 3.2-2.3 6.8-6.5 11.2z"/><circle cx="12" cy="10.2" r="2.3"/>'),
  parar: icone('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>'),
};
const SEM_CAMINHO = 'Não há caminho até aqui';

/** Por que a escolha ou a caminhada terminou. */
export type Fim = 'chegou' | 'parou' | 'cancelou' | 'comando manual';

export interface AcoesAndar {
  andar(): void;
  encerrar(): void;
  /** Toque sobre a HUD, em pixels CSS. Verdadeiro se for o segundo de um duplo no chão. */
  repetir(ponto: Vetor, instante: number): boolean;
}

/** Botões de "Andar até" e botão Parar. Só mostra o estado e repassa ações. */
export class HudAndar {
  private acoes: AcoesAndar | null = null;
  private readonly parar = document.createElement('button');

  constructor(
    private readonly raiz: HTMLElement,
    private readonly contextual: HudContextual,
    private readonly moveis: BotoesMoveis,
    private readonly anuncio: Anuncio,
  ) {
    this.parar.type = 'button';
    this.parar.className = 'painel botao primario parar';
    this.parar.title = 'Parar (Esc)';
    this.parar.innerHTML = `${ICONES.parar}Parar`;
    this.parar.hidden = true;
    raiz.append(this.parar);
    aoAcionar(this.parar, () => this.acoes?.encerrar());
  }

  /** Também limpa o que a cena anterior deixou aberto. */
  ligar(acoes: AcoesAndar): void {
    this.acoes = acoes;
    this.contextual.fechar();
    this.parar.hidden = true;
  }

  mostrarDestino({ objeto, haCaminho }: Extract<EstadoAndar, { tipo: 'destino' }>): void {
    const encerrar = () => this.acoes?.encerrar();
    this.contextual.abrir({
      nome: objeto ? this.moveis.nome(objeto.id) : 'Destino no chão',
      aoCancelar: encerrar,
      desviar: (ponto, instante) => this.acoes?.repetir(ponto, instante) ?? false,
      ...(haCaminho
        ? {
            botoes: [
              {
                texto: 'Andar até', icone: ICONES.alfinete, titulo: 'Andar até (Enter)', primario: true,
                acao: () => this.acoes?.andar(),
              },
              { texto: 'Cancelar', icone: FECHAR, titulo: 'Cancelar (Esc)', acao: encerrar },
            ],
          }
        : {
            aviso: SEM_CAMINHO,
            botoes: [{ texto: 'Fechar', icone: FECHAR, titulo: 'Fechar (Esc)', acao: encerrar }],
          }),
    });
    this.contextual.focar();
    this.parar.hidden = true;
    // Sem esmaecer, para a dica não ficar sob o botão Parar.
    this.raiz.querySelector('.dica')!.classList.add('sumir', 'na-hora');
    if (!haCaminho) this.anuncio.dizer(`${SEM_CAMINHO}.`);
  }

  mostrarAndando(): void {
    this.parar.hidden = false;
    focar(this.parar);
    this.contextual.fechar();
    this.anuncio.dizer('Andando.');
  }

  /** Chamar quando a caminhada acaba sem o jogador pedir, antes de mostrar o que vem depois. */
  pararVaiSumir(): void {
    vaiSumir(this.parar);
  }

  /** `alvo` é o móvel escolhido, que recebe o foco de volta. */
  mostrarFim(alvo: Objeto | null, fim: Fim): void {
    const ativo = document.activeElement;
    // O jogador pode ter levado o foco para outro botão durante a caminhada.
    if (ativo === document.body || ativo === this.parar || this.contextual.comFoco) {
      if (alvo && fim !== 'comando manual') focar(this.moveis.botao(alvo.id));
      else (ativo as HTMLElement).blur();
    }
    this.contextual.fechar();
    this.parar.hidden = true;
    if (fim === 'chegou') this.anuncio.dizer('Chegou.');
    else if (fim === 'parou') this.anuncio.dizer('Parou.');
  }
}
