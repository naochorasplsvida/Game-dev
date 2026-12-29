import { areaPiso, type Garagem } from './garagem';
import type { Retangulo, Vetor } from './geometria';
import { encontrarColisao } from './movimento';

/**
 * Distância entre os pontos da malha, em pixels do mundo. Divide a meia célula,
 * então o meio de um corredor de uma célula sempre tem pontos. Os vãos em volta
 * das partes sólidas do catálogo também têm, ou são estreitos demais para o corpo.
 */
const PASSO = 8;

/** Pontos do piso onde o centro do corpo do personagem pode ficar, linha a linha. */
export interface Malha {
  colunas: number;
  linhas: number;
  livre: boolean[];
}

export function criarMalha(g: Garagem, obstaculos: readonly Retangulo[]): Malha {
  const piso = areaPiso(g);
  const malha: Malha = {
    colunas: piso.largura / PASSO + 1,
    linhas: piso.altura / PASSO + 1,
    livre: [],
  };
  for (let no = 0; no < malha.colunas * malha.linhas; no++) {
    malha.livre.push(!encontrarColisao(posicaoDoNo(malha, no), obstaculos));
  }
  return malha;
}

export function posicaoDoNo(malha: Malha, no: number): Vetor {
  return { x: (no % malha.colunas) * PASSO, y: Math.floor(no / malha.colunas) * PASSO };
}

/** Nó livre mais próximo do ponto, ou -1 se não houver nenhum. */
export function noMaisProximo(malha: Malha, ponto: Vetor): number {
  let melhor = -1;
  let menor = Infinity;
  malha.livre.forEach((livre, no) => {
    if (!livre) return;
    const p = posicaoDoNo(malha, no);
    const distancia = Math.hypot(p.x - ponto.x, p.y - ponto.y);
    if (distancia < menor) {
      menor = distancia;
      melhor = no;
    }
  });
  return melhor;
}

/** Nós livres a até um passo do ponto, em cada eixo. */
export function nosEmVolta({ colunas, linhas, livre }: Malha, { x, y }: Vetor): number[] {
  const nos: number[] = [];
  for (let linha = Math.ceil(y / PASSO - 1); linha <= y / PASSO + 1; linha++) {
    for (let coluna = Math.ceil(x / PASSO - 1); coluna <= x / PASSO + 1; coluna++) {
      if (linha < 0 || linha >= linhas || coluna < 0 || coluna >= colunas) continue;
      const no = linha * colunas + coluna;
      if (livre[no]) nos.push(no);
    }
  }
  return nos;
}

export interface Regioes {
  /** Região de cada nó, ou -1 onde o corpo não cabe. */
  doNo: number[];
  /** Quantidade de nós de cada região. */
  tamanhos: number[];
}

/** Separa a malha em regiões que não se comunicam, com busca em largura. */
export function separarRegioes({ colunas, livre }: Malha): Regioes {
  const doNo = livre.map(() => -1);
  const tamanhos: number[] = [];
  for (let inicio = 0; inicio < livre.length; inicio++) {
    if (!livre[inicio] || doNo[inicio] !== -1) continue;
    const regiao = tamanhos.length;
    const fila = [inicio];
    doNo[inicio] = regiao;
    for (const no of fila) {
      const coluna = no % colunas;
      const vizinhos = [no - colunas, no + colunas];
      if (coluna > 0) vizinhos.push(no - 1);
      if (coluna < colunas - 1) vizinhos.push(no + 1);
      for (const v of vizinhos) {
        if (!livre[v] || doNo[v] !== -1) continue;
        doNo[v] = regiao;
        fila.push(v);
      }
    }
    tamanhos.push(fila.length);
  }
  return { doNo, tamanhos };
}
