import type { Partida } from '../regras/partida';
import { prazoDaDivida, progressoDaSemana, semanaAtual } from '../regras/relogio';
import { ALERTA, icone } from './pecas';

const PAUSA = icone('<path d="M8.5 5.5v13M15.5 5.5v13"/>');

const MODELO = `
  <span class="oculto"></span>
  <span class="rotulo" aria-hidden="true"></span>
  <span class="numero" aria-hidden="true">${PAUSA}${ALERTA}<strong></strong></span>
  <i></i>`;

/** A semana em curso, no topo. Chamar `atualizar` a cada quadro; só escreve o que mudou. */
export class HudSemana {
  private readonly elemento = document.createElement('div');
  private mostrado = '';
  private progresso = -1;

  constructor(topo: HTMLElement) {
    this.elemento.className = 'painel semana';
    this.elemento.innerHTML = MODELO;
    topo.append(this.elemento);
  }

  atualizar(partida: Partida, pausado: boolean): void {
    const semana = semanaAtual(partida);
    const ultima = prazoDaDivida(partida)?.faltam === 1;
    const mostrado = `${semana} ${pausado} ${ultima}`;
    if (mostrado !== this.mostrado) {
      this.mostrado = mostrado;
      this.elemento.classList.toggle('pausada', pausado);
      this.elemento.classList.toggle('ultima', ultima && !pausado);
      this.achar('.oculto').textContent = `Semana ${semana}${pausado ? ', em pausa' : ''}`;
      this.achar('.rotulo').textContent = pausado ? 'Em pausa' : 'Semana';
      this.achar('strong').textContent = String(semana);
    }
    const progresso = Math.round(progressoDaSemana(partida) * 1000) / 1000;
    if (progresso === this.progresso) return;
    this.progresso = progresso;
    this.achar('i').style.setProperty('--progresso', String(progresso));
  }

  private achar(seletor: string): HTMLElement {
    return this.elemento.querySelector<HTMLElement>(seletor)!;
  }
}
