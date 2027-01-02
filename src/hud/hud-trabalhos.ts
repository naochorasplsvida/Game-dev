import { TRABALHOS, type Faixa, type Habilidade, type IdTrabalho } from '../regras/catalogo-trabalhos';
import type { EstadoTrabalhos } from '../regras/modo-trabalhos';
import { formatarDinheiro, type Partida } from '../regras/partida';
import { SEMANA, emSemanas, formatarDuracao, formatarPrazo } from '../regras/tempo';
import { andamento, recusaDeAceitar, type Andamento, type ContaVencida, type Oferta } from '../regras/trabalhos';
import type { Anuncio } from './anuncio';
import { Janela, destacar } from './janela';
import { ALERTA, FECHAR, aoAcionar, focar } from './pecas';
import './hud-trabalhos.css';

const MODELO = `
  <section class="painel quadro trabalhos" role="dialog" aria-modal="true" aria-labelledby="titulo-trabalhos">
    <header>
      <h2 id="titulo-trabalhos" tabindex="-1"></h2>
      <button class="botao" type="button" data-acao="fechar" aria-label="Fechar os trabalhos" title="Fechar">${FECHAR}</button>
    </header>
    <div class="meio rola"><div class="conteudo"></div></div>
    <footer></footer>
  </section>`;

const FAIXA: Record<Faixa, string> = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil', grande: 'Grande' };
const HABILIDADE: Record<Habilidade, string> = { programacao: 'Programação', arte: 'Arte', design: 'Design' };
const OCUPADO = 'Termine o trabalho atual antes';

const barra = (pronto: number): string => `<div class="andamento"><i style="width: ${pronto}%"></i></div>`;
const semTempo = ({ daTempo }: Andamento): string => (daTempo ? '' : `<p class="motivo">${ALERTA}Não vai dar tempo</p>`);
const dados = (linhas: readonly (readonly [string, string])[]): string =>
  `<dl>${linhas.map(([nome, valor]) => `<div><dt>${nome}</dt><dd>${valor}</dd></div>`).join('')}</dl>`;
/** Em semanas e em tempo, para comparar com o do trabalho. */
const comTempo = (ms: number): string =>
  (ms < SEMANA ? formatarPrazo(ms) : `${formatarPrazo(ms)} (${formatarDuracao(ms)})`);

function itemAtual(a: Andamento): string {
  const { nome } = TRABALHOS[a.trabalho];
  return `
    <button class="oferta atual" type="button" data-atual>
      <span class="nome">${nome}</span><span class="paga">${a.pronto}%</span>
      ${barra(a.pronto)}
      <span class="apoio">Trabalho atual · faltam ${formatarDuracao(a.falta)} · prazo: ${formatarPrazo(a.prazo)}</span>
    </button>${semTempo(a)}`;
}

function itemDaOferta({ id, trabalho }: Oferta): string {
  const { nome, faixa, habilidade, paga, duracao, prazo } = TRABALHOS[trabalho];
  const [tempo, semanas] = [formatarDuracao(duracao), emSemanas(prazo)];
  const lido = [nome, formatarDinheiro(paga), HABILIDADE[habilidade], FAIXA[faixa].toLowerCase(), tempo, `prazo de ${semanas}`];
  return `
    <button class="oferta" type="button" data-oferta="${id}" aria-label="${lido.join(', ')}">
      <span class="nome">${nome}</span><span class="paga">${formatarDinheiro(paga)}</span>
      <span class="apoio">${HABILIDADE[habilidade]} · ${FAIXA[faixa]}</span>
      <span class="apoio">${tempo} · prazo de ${semanas}</span>
    </button>`;
}

export interface AcoesTrabalhos {
  fechar(): void;
  voltar(): void;
  escolher(oferta: number): void;
  verAtual(): void;
  aceitar(): void;
  /** Volta ao trabalho aceito. */
  continuar(): void;
  verLista(): void;
}

interface Tela {
  titulo: string;
  conteudo: string;
  /** No rodapé, na ordem. Sem nenhum, ele não aparece. */
  botoes: readonly { texto: string; acao: () => void; primario?: boolean; bloqueado?: boolean }[];
  /** Por que um dos botões está bloqueado. */
  motivo?: string;
}

/** Janela "Trabalhos rápidos", com a lista, o detalhe, o trabalho atual e a conta. Só mostra o estado e repassa ações. */
export class HudTrabalhos {
  private acoes: AcoesTrabalhos | null = null;
  /** Até onde a lista estava rolada, e o item que o jogador abriu. */
  private rolagem = 0;
  private aberto = '';
  readonly janela: Janela;

  constructor(raiz: HTMLElement, private readonly anuncio: Anuncio) {
    this.janela = new Janela(raiz, MODELO, () => this.acoes?.voltar());
    aoAcionar(this.janela.achar('[data-acao=fechar]'), () => this.acoes?.fechar());
  }

  ligar(acoes: AcoesTrabalhos): void {
    this.acoes = acoes;
  }

  mostrar(estado: EstadoTrabalhos, antes: EstadoTrabalhos, partida: Partida): void {
    const meio = this.janela.achar('.meio');
    if (antes.tipo === 'lista') this.rolagem = meio.scrollTop;
    this.janela.alternar(estado.tipo !== 'fechada', false);
    if (estado.tipo === 'fechada') return;
    this.desenhar(this.telaDe(estado, partida));
    const voltou = estado.tipo === 'lista' && (antes.tipo === 'detalhe' || antes.tipo === 'atual');
    if (estado.tipo === 'detalhe') this.aberto = `[data-oferta="${estado.oferta}"]`;
    if (estado.tipo === 'atual') this.aberto = '[data-atual]';
    this.janela.rolarAoTopo();
    if (voltou) meio.scrollTop = this.rolagem;
    this.janela.medirRolagem();
    focar(voltou ? this.janela.achar(this.aberto) : this.janela.achar('h2'));
  }

  /** O jogador tentou aceitar sem poder. */
  recusar(): void {
    const motivo = this.janela.achar('footer .motivo');
    if (!motivo) return;
    destacar(motivo);
    this.anuncio.dizer(`${motivo.textContent}.`);
  }

  private telaDe(estado: Exclude<EstadoTrabalhos, { tipo: 'fechada' }>, partida: Partida): Tela {
    const { ofertas } = partida.trabalhos;
    const atual = andamento(partida);
    if (estado.tipo === 'conta') return this.conta(estado.conta);
    if (estado.tipo === 'atual' && atual) return this.atual(atual);
    const oferta = estado.tipo === 'detalhe' && ofertas.find((o) => o.id === estado.oferta);
    if (oferta) return this.detalhe(oferta, partida);
    const vazia = '<div class="vazia"><h3>Nenhum trabalho agora.</h3><p>Novos pedidos chegam com o tempo.</p></div>';
    return {
      titulo: 'Trabalhos rápidos',
      conteudo: `${atual ? itemAtual(atual) : ''}<div class="ofertas">${ofertas.map(itemDaOferta).join('')}</div>`
        + (ofertas.length === 0 ? vazia : ''),
      botoes: ofertas.length === 0 ? [{ texto: 'Fechar', primario: true, acao: () => this.acoes?.fechar() }] : [],
    };
  }

  private detalhe({ id, trabalho, some }: Oferta, partida: Partida): Tela {
    const { nome, descricao, faixa, habilidade, paga, duracao, prazo } = TRABALHOS[trabalho];
    const recusa = recusaDeAceitar(partida, id);
    return {
      titulo: nome,
      conteudo: `<p class="descricao">${descricao}</p>${dados([
        ['Paga', formatarDinheiro(paga)],
        ['Tempo', formatarDuracao(duracao)],
        ['Prazo', comTempo(prazo * SEMANA)],
        ['Sai da lista', `em ${formatarDuracao(Math.ceil((some - partida.tempo) / 60_000) * 60_000)}`],
        ['Habilidade', HABILIDADE[habilidade]],
        ['Dificuldade', FAIXA[faixa]],
      ])}`,
      ...(recusa === 'ocupado' ? { motivo: OCUPADO } : {}),
      botoes: [
        { texto: 'Voltar', acao: () => this.acoes?.voltar() },
        { texto: 'Aceitar trabalho', primario: true, bloqueado: recusa !== null, acao: () => this.acoes?.aceitar() },
      ],
    };
  }

  private atual(a: Andamento): Tela {
    const { nome, descricao } = TRABALHOS[a.trabalho];
    return {
      titulo: nome,
      conteudo: `<p class="descricao">${descricao}</p>${barra(a.pronto)}${semTempo(a)}${dados([
        ['Pronto', `${a.pronto}%`],
        ['Falta', formatarDuracao(a.falta)],
        ['Prazo', comTempo(a.prazo)],
        ['Paga', `${formatarDinheiro(a.paga)} no prazo`],
        ['Se vencer', 'só a parte pronta, com desconto'],
      ])}`,
      botoes: [
        { texto: 'Voltar', acao: () => this.acoes?.voltar() },
        { texto: 'Continuar', primario: true, acao: () => this.acoes?.continuar() },
      ],
    };
  }

  private conta({ trabalho, pronto, combinado, faltou, desconto, recebido }: ContaVencida): Tela {
    const menos = (centavos: number): string => `− ${formatarDinheiro(centavos)}`;
    return {
      titulo: 'Conta do trabalho',
      conteudo: `<p class="descricao">${nomeDo(trabalho)}: ${pronto}% pronto quando o prazo acabou.</p>${dados([
        ['Valor combinado', formatarDinheiro(combinado)],
        [`Parte que faltou (${100 - pronto}%)`, menos(faltou)],
        ['Desconto por atraso', menos(desconto)],
        ['<strong>Você recebeu</strong>', `<strong>${formatarDinheiro(recebido)}</strong>`],
      ])}`,
      botoes: [
        { texto: 'Ver trabalhos', acao: () => this.acoes?.verLista() },
        { texto: 'Fechar', primario: true, acao: () => this.acoes?.fechar() },
      ],
    };
  }

  private desenhar({ titulo, conteudo, botoes, motivo }: Tela): void {
    const { janela } = this;
    janela.escrever('h2', titulo);
    janela.achar('.conteudo').innerHTML = conteudo;
    for (const item of janela.achar('.conteudo').querySelectorAll<HTMLElement>('.oferta')) {
      const { oferta } = item.dataset;
      aoAcionar(item, () => (oferta ? this.acoes?.escolher(Number(oferta)) : this.acoes?.verAtual()));
    }
    const rodape = janela.achar('footer');
    rodape.hidden = botoes.length === 0;
    rodape.innerHTML = motivo ? `<p class="motivo" id="motivo-trabalho">${ALERTA}<span>${motivo}</span></p>` : '';
    rodape.append(...botoes.map(({ texto, acao, primario, bloqueado }) => {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = primario ? 'botao primario' : 'botao';
      botao.textContent = texto;
      if (bloqueado) {
        botao.setAttribute('aria-disabled', 'true');
        botao.setAttribute('aria-describedby', 'motivo-trabalho');
      }
      aoAcionar(botao, acao);
      return botao;
    }));
  }
}

const nomeDo = (trabalho: IdTrabalho): string => TRABALHOS[trabalho].nome;
