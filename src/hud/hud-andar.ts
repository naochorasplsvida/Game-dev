import type { Objeto } from '../regras/construcao';
import type { Vetor } from '../regras/geometria';
import type { EstadoAndar } from '../regras/modo-andar';
import type { Anuncio } from './anuncio';
import { NOME_DO_CARRO, type BotoesMoveis } from './botoes-moveis';
import type { BotaoContextual, ConteudoContextual, HudContextual } from './hud-contextual';
import { CARRO, FECHAR, SAIR, aoAcionar, focar, icone, vaiSumir } from './pecas';
import './hud-andar.css';

const ICONES = {
  alfinete: icone('<path d="M12 21.5c-4.2-4.4-6.5-8-6.5-11.2a6.5 6.5 0 0 1 13 0c0 3.2-2.3 6.8-6.5 11.2z"/><circle cx="12" cy="10.2" r="2.3"/>'),
  trabalhos: icone('<rect x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 14h7M8.5 17.5h4"/>'),
  continuar: icone('<path d="M8 5.5v13l10.5-6.5z"/>'),
  jogo: icone('<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7.5 10.5v4M5.5 12.5h4M15.5 11.5v.1M18 13.8v.1"/>'),
  parar: icone('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>'),
};
const SEM_CAMINHO = 'Não há caminho até aqui';

/** Por que a escolha ou a caminhada terminou. */
export type Fim = 'chegou' | 'parou' | 'cancelou' | 'comando manual';

/** O que muda nas opções do computador. */
export type SituacaoDoComputador = 'sem-trabalho' | 'em-pausa' | 'trabalhando' | 'sem-caminho';

export interface AcoesAndar {
  andar(): void;
  /** Vai ao computador escolhido e volta ao trabalho aceito. */
  continuarTrabalho(): void;
  abrirTrabalhos(): void;
  venderCarro(): void;
  encerrar(): void;
  /** Toque sobre a HUD, em pixels CSS. Verdadeiro se for o segundo de um duplo no chão. */
  repetir(ponto: Vetor, instante: number): boolean;
}

/** Botões do chão, do computador e do carro, e botão Parar. Só mostra o estado e repassa ações. */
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

  /** Um lugar no chão. */
  mostrarDestino({ haCaminho }: Extract<EstadoAndar, { tipo: 'destino' }>): void {
    this.abrir({
      nome: 'Destino no chão',
      desviar: (ponto, instante) => this.acoes?.repetir(ponto, instante) ?? false,
      ...(haCaminho
        ? {
            botoes: [
              {
                texto: 'Andar até', icone: ICONES.alfinete, titulo: 'Andar até (Enter)', primario: true,
                acao: () => this.acoes?.andar(),
              },
              this.sair(),
            ],
          }
        : { aviso: SEM_CAMINHO, botoes: [this.sair()] }),
    });
    if (!haCaminho) this.anuncio.dizer(`${SEM_CAMINHO}.`);
  }

  mostrarComputador(computador: Objeto, situacao: SituacaoDoComputador): void {
    const trabalhos = {
      texto: 'Trabalhos rápidos', icone: ICONES.trabalhos, primario: situacao !== 'em-pausa',
      acao: () => this.acoes?.abrirTrabalhos(),
    };
    const continuar = {
      texto: 'Continuar trabalho', icone: ICONES.continuar, primario: true,
      acao: () => this.acoes?.continuarTrabalho(),
    };
    this.abrir({
      nome: this.moveis.nome(computador.id),
      emColuna: true,
      ...(situacao === 'sem-caminho' ? { aviso: SEM_CAMINHO } : {}),
      botoes: [
        ...(situacao === 'em-pausa' ? [continuar] : []),
        trabalhos,
        { texto: 'Criar jogo', icone: ICONES.jogo, bloqueio: 'Em breve' },
        this.sair(),
      ],
    });
    if (situacao === 'sem-caminho') this.anuncio.dizer(`${SEM_CAMINHO}.`);
  }

  mostrarCarro(): void {
    this.abrir({
      nome: NOME_DO_CARRO,
      emColuna: true,
      botoes: [
        { texto: 'Vender carro', icone: CARRO, acao: () => this.acoes?.venderCarro() },
        this.sair(),
      ],
    });
  }

  private sair(): BotaoContextual {
    return { texto: SAIR, icone: FECHAR, titulo: 'Fechar (Esc)', acao: () => this.acoes?.encerrar() };
  }

  private abrir(conteudo: Omit<ConteudoContextual, 'aoCancelar'>): void {
    this.contextual.abrir({ ...conteudo, aoCancelar: () => this.acoes?.encerrar() });
    this.contextual.focar();
    this.parar.hidden = true;
    // Sem esmaecer, para a dica não ficar sob o botão Parar.
    this.raiz.querySelector('.dica')!.classList.add('sumir', 'na-hora');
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

  /** `alvo` é o botão do que estava escolhido, que recebe o foco de volta. */
  mostrarFim(alvo: HTMLElement | null, fim: Fim): void {
    const ativo = document.activeElement;
    // O jogador pode ter levado o foco para outro botão durante a caminhada.
    if (ativo === document.body || ativo === this.parar || this.contextual.comFoco) {
      if (alvo && fim !== 'comando manual') focar(alvo);
      else (ativo as HTMLElement).blur();
    }
    this.contextual.fechar();
    this.parar.hidden = true;
    if (fim === 'chegou') this.anuncio.dizer('Chegou.');
    else if (fim === 'parou') this.anuncio.dizer('Parou.');
  }
}
