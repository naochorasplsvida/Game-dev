import { CELULA, areaPiso, paredes, type Garagem } from './garagem';
import type { Retangulo, Vetor } from './geometria';
import { criarMalha, noMaisProximo, separarRegioes } from './malha';
import { CORPO, encontrarColisao } from './movimento';

/** Lado para onde a frente do objeto aponta, em sentido horário. */
export const ROTACOES = ['sul', 'oeste', 'norte', 'leste'] as const;
export type Rotacao = (typeof ROTACOES)[number];

export interface Tamanho {
  colunas: number;
  linhas: number;
}

/** Medidas com a frente, o lado onde a pessoa usa, voltada para o sul. */
export const CATALOGO = {
  'kit-basico': { colunas: 3, linhas: 2 },
} satisfies Record<string, Tamanho>;
export type TipoObjeto = keyof typeof CATALOGO;

/** `coluna` e `linha` são a célula do canto superior esquerdo da área ocupada. */
export interface Objeto {
  id: number;
  tipo: TipoObjeto;
  coluna: number;
  linha: number;
  rotacao: Rotacao;
}

export type Validade = 'valido' | 'fora' | 'ocupado' | 'sem-acesso';

const SENTIDO: Record<Rotacao, Vetor> = {
  sul: { x: 0, y: 1 },
  oeste: { x: -1, y: 0 },
  norte: { x: 0, y: -1 },
  leste: { x: 1, y: 0 },
};

export function tamanhoDe({ tipo, rotacao }: Pick<Objeto, 'tipo' | 'rotacao'>): Tamanho {
  const { colunas, linhas } = CATALOGO[tipo];
  const deitado = rotacao === 'leste' || rotacao === 'oeste';
  return deitado ? { colunas: linhas, linhas: colunas } : { colunas, linhas };
}

export function celulasDe(o: Objeto): { coluna: number; linha: number }[] {
  const { colunas, linhas } = tamanhoDe(o);
  return Array.from({ length: colunas * linhas }, (_, i) => ({
    coluna: o.coluna + (i % colunas),
    linha: o.linha + Math.floor(i / colunas),
  }));
}

/** Área ocupada no piso, em pixels do mundo. É toda sólida. */
export function retanguloDe(o: Objeto): Retangulo {
  const { colunas, linhas } = tamanhoDe(o);
  return {
    x: o.coluna * CELULA,
    y: o.linha * CELULA,
    largura: colunas * CELULA,
    altura: linhas * CELULA,
  };
}

/** Onde ficam os pés de quem usa o objeto: no meio da célula em frente ao centro dele. */
export function pontoDeUso(o: Objeto): Vetor {
  const { x, y, largura, altura } = retanguloDe(o);
  const s = SENTIDO[o.rotacao];
  return {
    x: x + largura / 2 + s.x * (largura + CELULA) / 2,
    y: y + altura / 2 + s.y * (altura + CELULA) / 2,
  };
}

/**
 * Gira 90 graus em sentido horário, com o centro o mais perto possível de onde
 * estava. Longe das paredes, quatro giros voltam ao mesmo lugar.
 */
export function girar(o: Objeto, g: Garagem): Objeto {
  const rotacao = ROTACOES[(ROTACOES.indexOf(o.rotacao) + 1) % ROTACOES.length]!;
  const antes = tamanhoDe(o);
  const depois = tamanhoDe({ tipo: o.tipo, rotacao });
  return {
    ...o,
    rotacao,
    coluna: manterCentro(o.coluna, antes.colunas, depois.colunas, g.colunas),
    linha: manterCentro(o.linha, antes.linhas, depois.linhas, g.linhas),
  };
}

/** Novo início, em um eixo, de um objeto que passa de `antes` para `depois` células. */
function manterCentro(inicio: number, antes: number, depois: number, limite: number): number {
  const sobra = (antes - depois) / 2;
  // Se o centro cai no meio de uma célula, os dois lados ficam à mesma distância. Truncar
  // escolhe sempre o mesmo, para o objeto não escorregar; o outro serve junto à parede.
  const preferido = inicio + Math.trunc(sobra);
  const outro = inicio + Math.floor(sobra) + Math.ceil(sobra) - Math.trunc(sobra);
  const cabe = (n: number): boolean => n >= 0 && n + depois <= limite;
  return !cabe(preferido) && cabe(outro) ? outro : preferido;
}

export function obstaculosDe(g: Garagem, objetos: readonly Objeto[]): Retangulo[] {
  return [...paredes(g), ...objetos.map(retanguloDe)];
}

/**
 * Diz se o objeto pode ficar onde está. Ao reposicionar, `objetos` pode incluir
 * a versão antiga dele, reconhecida pelo id e ignorada.
 *
 * É 'sem-acesso' quando o corpo do personagem não alcança a frente de algum
 * computador, ou quando o piso fica dividido em partes sem passagem entre elas.
 * Só conta como parte o lugar onde o corpo cabe.
 */
export function validarPosicao(objeto: Objeto, objetos: readonly Objeto[], g: Garagem): Validade {
  const piso = areaPiso(g);
  const r = retanguloDe(objeto);
  if (r.x < 0 || r.y < 0 || r.x + r.largura > piso.largura || r.y + r.altura > piso.altura) {
    return 'fora';
  }

  const outros = objetos.filter((o) => o.id !== objeto.id);
  if (outros.some((o) => sobrepoe(r, retanguloDe(o)))) return 'ocupado';

  const todos = [...outros, objeto];
  const obstaculos = obstaculosDe(g, todos);
  // Com o piso todo ligado, basta a frente estar livre para ser alcançável.
  const ligado = separarRegioes(criarMalha(g, obstaculos)).tamanhos.length === 1;
  const frentesLivres = todos.every((o) => !encontrarColisao(pontoDeUso(o), obstaculos));
  return ligado && frentesLivres ? 'valido' : 'sem-acesso';
}

/**
 * Posição mais próxima em que o personagem não fica dentro de um objeto nem
 * preso em um canto fechado. Se ele já estiver livre, devolve a própria posição.
 */
export function posicaoLivre(posicao: Vetor, objetos: readonly Objeto[], g: Garagem): Vetor {
  const obstaculos = obstaculosDe(g, objetos);
  if (!encontrarColisao(posicao, obstaculos)) return { ...posicao };

  const malha = criarMalha(g, obstaculos);
  const { doNo, tamanhos } = separarRegioes(malha);
  const maior = tamanhos.indexOf(Math.max(...tamanhos));

  // A posição livre mais próxima sempre encosta em um obstáculo, em um ou nos dois eixos.
  const xs = [posicao.x];
  const ys = [posicao.y];
  for (const o of obstaculos) {
    xs.push(o.x - CORPO.largura / 2, o.x + o.largura + CORPO.largura / 2);
    ys.push(o.y - CORPO.altura / 2, o.y + o.altura + CORPO.altura / 2);
  }
  const distancia = (p: Vetor): number => Math.hypot(p.x - posicao.x, p.y - posicao.y);
  const piso = areaPiso(g);
  const livre = xs
    .flatMap((x) => ys.map((y) => ({ x, y })))
    .filter((p) => p.x > 0 && p.y > 0 && p.x < piso.largura && p.y < piso.altura)
    .sort((a, b) => distancia(a) - distancia(b))
    .find((p) => !encontrarColisao(p, obstaculos) && doNo[noMaisProximo(malha, p)] === maior);
  return livre ?? { ...posicao };
}

function sobrepoe(a: Retangulo, b: Retangulo): boolean {
  return (
    a.x < b.x + b.largura && a.x + a.largura > b.x && a.y < b.y + b.altura && a.y + a.altura > b.y
  );
}
