import { CELULA, areaPiso, type Garagem } from './garagem';
import type { Retangulo } from './geometria';
import type { Partida } from './partida';

/** O carro da garagem. Só existe um, e ele não se move. `coluna` e `linha` são a célula do canto superior esquerdo. */
export interface Carro {
  coluna: number;
  linha: number;
}

export const CARRO_INICIAL: Readonly<Carro> = { coluna: 6, linha: 0 };

/** O que a venda paga, em centavos. */
export const PRECO_DO_CARRO = 450_00;

export const MODELO_CARRO = {
  colunas: 4,
  linhas: 5,
  /** O que segura quem anda, em pixels a partir do canto da área ocupada. Os retrovisores ficam de fora. */
  solido: { x: 17, y: 0, largura: 94, altura: 156 },
  /** Linha do piso que separa quem passa atrás de quem passa na frente, a partir do topo da área. */
  base: 156,
};

/** Área ocupada no piso, em pixels do mundo. Nenhum móvel pode ficar sobre ela. */
export function areaDoCarro({ coluna, linha }: Carro): Retangulo {
  return {
    x: coluna * CELULA,
    y: linha * CELULA,
    largura: MODELO_CARRO.colunas * CELULA,
    altura: MODELO_CARRO.linhas * CELULA,
  };
}

/** A parte do carro que segura o personagem, em pixels do mundo. */
export function solidoDoCarro(carro: Carro): Retangulo {
  const { x, y } = areaDoCarro(carro);
  const { solido } = MODELO_CARRO;
  return { ...solido, x: x + solido.x, y: y + solido.y };
}

/** O piso entre o carro e a parede da frente. */
export function frenteDoCarro(carro: Carro, g: Garagem): Retangulo {
  const { x, y, largura, altura } = areaDoCarro(carro);
  return { x, y: y + altura, largura, altura: areaPiso(g).altura - y - altura };
}

export type RecusaVenda = 'falida' | 'ultima-chance' | 'sem-carro';

/** Por que o carro não pode ser vendido agora, ou nulo se pode. */
export function recusaDeVender({ falida, ultimaChance, garagem }: Partida): RecusaVenda | null {
  if (falida) return 'falida';
  if (ultimaChance) return 'ultima-chance';
  return garagem.carro ? null : 'sem-carro';
}

/** Paga o carro e libera o lugar dele, uma vez só. Se recusar, nada muda. */
export function venderCarro(partida: Partida): RecusaVenda | null {
  const recusa = recusaDeVender(partida);
  if (recusa) return recusa;
  partida.garagem.carro = null;
  partida.dinheiro += PRECO_DO_CARRO;
  return null;
}
