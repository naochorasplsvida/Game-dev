import { CELULA } from './garagem';
import type { Retangulo } from './geometria';
import type { Partida } from './partida';

/** O carro da garagem. Só existe um, e ele não se move. `coluna` e `linha` são a célula do canto superior esquerdo. */
export interface Carro {
  coluna: number;
  linha: number;
}

export const CARRO_INICIAL: Readonly<Carro> = { coluna: 6, linha: 0 };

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

/** Tira o carro da garagem e libera o lugar. Diz se havia um. Ainda não mexe no dinheiro. */
export function retirarCarro(partida: Partida): boolean {
  if (!partida.garagem.carro) return false;
  partida.garagem.carro = null;
  return true;
}
