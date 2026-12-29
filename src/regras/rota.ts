import { pontosEncostados, type Piso } from './construcao';
import type { Vetor } from './geometria';
import { nosEmVolta, posicaoDoNo } from './malha';
import { caminhoLivre, encontrarColisao } from './movimento';

const distancia = (a: Vetor, b: Vetor): number => Math.hypot(b.x - a.x, b.y - a.y);

/** Nós por onde quem está em `p` entra na malha, em linha reta. */
function acessos({ malha, obstaculos }: Piso, p: Vetor): number[] {
  return nosEmVolta(malha, p).filter((no) => caminhoLivre(p, posicaoDoNo(malha, no), obstaculos));
}

/** Ponto mais próximo de `alvo` em que o corpo cabe e a que se chega saindo de `de`. */
export function pontoAlcancavel(piso: Piso, de: Vetor, alvo: Vetor): Vetor | null {
  const regioes = new Set(acessos(piso, de).map((no) => piso.doNo[no]));
  const serve = (p: Vetor): boolean =>
    !encontrarColisao(p, piso.obstaculos) &&
    acessos(piso, p).some((no) => regioes.has(piso.doNo[no]));
  return pontosEncostados(alvo, piso.obstaculos).find(serve) ?? null;
}

/**
 * Pontos a percorrer em linha reta de `de` até `ate`, sem incluir `de`. Nulo se
 * não houver caminho.
 */
export function encontrarRota(piso: Piso, de: Vetor, ate: Vetor): Vetor[] | null {
  if (encontrarColisao(ate, piso.obstaculos)) return null;
  if (caminhoLivre(de, ate, piso.obstaculos)) return [ate];
  const nos = buscar(piso, de, ate);
  return nos && suavizar(piso, [de, ...nos.map((no) => posicaoDoNo(piso.malha, no)), ate]);
}

/** A* pelos nós da malha, em oito direções. */
function buscar(piso: Piso, de: Vetor, ate: Vetor): number[] | null {
  const { malha, obstaculos } = piso;
  const { colunas, livre } = malha;
  const chegadas = new Set(acessos(piso, ate));
  const custo = new Map<number, number>();
  const anterior = new Map<number, number>();
  const estimativa = new Map<number, number>();
  const abertos = new Set<number>();
  const abrir = (no: number, novo: number, vindoDe?: number): void => {
    if (novo >= (custo.get(no) ?? Infinity)) return;
    custo.set(no, novo);
    estimativa.set(no, novo + distancia(posicaoDoNo(malha, no), ate));
    if (vindoDe !== undefined) anterior.set(no, vindoDe);
    abertos.add(no);
  };
  for (const no of acessos(piso, de)) abrir(no, distancia(de, posicaoDoNo(malha, no)));

  while (abertos.size > 0) {
    let atual = -1;
    for (const no of abertos) {
      if (atual === -1 || estimativa.get(no)! < estimativa.get(atual)!) atual = no;
    }
    abertos.delete(atual);
    if (chegadas.has(atual)) {
      const nos = [atual];
      for (let no = anterior.get(atual); no !== undefined; no = anterior.get(no)) nos.unshift(no);
      return nos;
    }
    const p = posicaoDoNo(malha, atual);
    for (const dy of [-1, 0, 1]) {
      for (const dx of [-1, 0, 1]) {
        const no = atual + dy * colunas + dx;
        const coluna = (atual % colunas) + dx;
        if ((dx === 0 && dy === 0) || coluna < 0 || coluna >= colunas || !livre[no]) continue;
        const q = posicaoDoNo(malha, no);
        // Na diagonal, os dois nós podem estar livres e a quina entre eles não.
        if (caminhoLivre(p, q, obstaculos)) abrir(no, custo.get(atual)! + distancia(p, q), atual);
      }
    }
  }
  return null;
}

/** Tira os pontos que dá para pular em linha reta. O caminho da malha tem um a cada passo. */
function suavizar({ obstaculos }: Piso, pontos: readonly Vetor[]): Vetor[] {
  const rota: Vetor[] = [];
  let i = 0;
  while (i < pontos.length - 1) {
    let j = pontos.length - 1;
    while (j > i + 1 && !caminhoLivre(pontos[i]!, pontos[j]!, obstaculos)) j--;
    rota.push(pontos[j]!);
    i = j;
  }
  return rota;
}
