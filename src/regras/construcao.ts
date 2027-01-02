import { areaDoCarro, frenteDoCarro, solidoDoCarro } from './carro';
import type { Direcao } from './direcao';
import { CELULA, areaPiso, paredes, type Garagem } from './garagem';
import type { Retangulo, Vetor } from './geometria';
import { criarMalha, noMaisProximo, posicaoDoNo, separarRegioes } from './malha';
import { CORPO, encontrarColisao } from './movimento';

/** Lado para onde a frente do objeto aponta, em sentido horário. */
export const ROTACOES = ['sul', 'oeste', 'norte', 'leste'] as const;
export type Rotacao = (typeof ROTACOES)[number];

export interface Tamanho {
  colunas: number;
  linhas: number;
}

export interface Modelo extends Tamanho {
  nome: string;
  /**
   * O que segura quem anda, em pixels a partir do canto da área ocupada. O
   * resto da área é piso livre, mas nenhum outro objeto pode ficar sobre ela.
   */
  solidos: Record<Rotacao, readonly Retangulo[]>;
  /** Linha do piso que separa quem passa atrás de quem passa na frente, a partir do topo da área. */
  base: Record<Rotacao, number>;
  /** Ao lado da cadeira, onde ficam os pés antes de sentar e depois de levantar, e para onde olha. */
  uso: Record<Rotacao, Vetor & { direcao: Direcao }>;
}

/** Medidas com a frente, o lado onde a pessoa usa, voltada para o sul. */
export const CATALOGO = {
  'kit-basico': {
    nome: 'Kit de computador básico',
    colunas: 3,
    linhas: 2,
    // Mesa e cadeira, medidas em MESA e ASSENTO de ferramentas/gerar_arte.py. A cadeira
    // encosta na mesa porque o vão entre as duas é menor do que o corpo.
    solidos: {
      sul: [{ x: 0, y: 0, largura: 96, altura: 38 }, { x: 37, y: 38, largura: 22, altura: 19 }],
      oeste: [{ x: 26, y: 0, largura: 38, altura: 96 }, { x: 6, y: 38, largura: 20, altura: 20 }],
      norte: [{ x: 0, y: 26, largura: 96, altura: 38 }, { x: 37, y: 6, largura: 22, altura: 20 }],
      leste: [{ x: 0, y: 0, largura: 38, altura: 96 }, { x: 38, y: 38, largura: 20, altura: 20 }],
    },
    // De lado, quem passa ao sul da cadeira fica na frente dela.
    base: { sul: 38, oeste: 58, norte: 64, leste: 58 },
    // A coluna 0 de src/assets/kit-trabalhando.png o mostra exatamente ali.
    uso: {
      sul: { x: 26, y: 48, direcao: 'leste' },
      oeste: { x: 15, y: 66, direcao: 'norte' },
      norte: { x: 26, y: 16, direcao: 'leste' },
      leste: { x: 49, y: 66, direcao: 'norte' },
    },
  },
} satisfies Record<string, Modelo>;
export type TipoObjeto = keyof typeof CATALOGO;

/** `coluna` e `linha` são a célula do canto superior esquerdo da área ocupada. */
export interface Objeto {
  id: number;
  tipo: TipoObjeto;
  coluna: number;
  linha: number;
  rotacao: Rotacao;
}

export type Validade =
  | 'valido' | 'fora' | 'ocupado' | 'no-carro'
  /** O corpo do personagem não alcança a frente do próprio objeto, ou a de outro. */
  | 'sem-acesso' | 'bloqueia-outro'
  /** O piso fica dividido em partes sem passagem entre elas. */
  | 'bloqueia-passagem';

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

/** Área ocupada no piso, em pixels do mundo. Nenhum outro objeto pode ficar sobre ela. */
export function retanguloDe(o: Objeto): Retangulo {
  const { colunas, linhas } = tamanhoDe(o);
  return {
    x: o.coluna * CELULA,
    y: o.linha * CELULA,
    largura: colunas * CELULA,
    altura: linhas * CELULA,
  };
}

/** As partes do objeto que seguram o personagem, em pixels do mundo. */
export function solidosDe(o: Objeto): Retangulo[] {
  const { x, y } = retanguloDe(o);
  return CATALOGO[o.tipo].solidos[o.rotacao].map((s) => ({ ...s, x: x + s.x, y: y + s.y }));
}

/** O meio da célula em frente ao centro do objeto, que precisa ficar livre. */
export function frenteDe(o: Objeto): Vetor {
  const { x, y, largura, altura } = retanguloDe(o);
  const s = SENTIDO[o.rotacao];
  return {
    x: x + largura / 2 + s.x * (largura + CELULA) / 2,
    y: y + altura / 2 + s.y * (altura + CELULA) / 2,
  };
}

/** Onde ficam os pés de quem vai usar o objeto. */
export function pontoDeUso(o: Objeto): Vetor {
  const { x, y } = retanguloDe(o);
  const uso = CATALOGO[o.tipo].uso[o.rotacao];
  return { x: x + uso.x, y: y + uso.y };
}

/** Para onde olha quem está em `pontoDeUso`. */
export const direcaoDeUso = (o: Objeto): Direcao => CATALOGO[o.tipo].uso[o.rotacao].direcao;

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
  return [...paredes(g), ...(g.carro ? [solidoDoCarro(g.carro)] : []), ...objetos.flatMap(solidosDe)];
}

/** Tudo o que ocupa o piso e onde nenhum móvel novo pode ficar. */
const areasOcupadas = (g: Garagem, objetos: readonly Objeto[]): Retangulo[] =>
  [...(g.carro ? [areaDoCarro(g.carro)] : []), ...objetos.map(retanguloDe)];

/** O piso em que se pode andar, já separado em regiões que não se comunicam. */
export function analisarPiso(g: Garagem, objetos: readonly Objeto[]) {
  const obstaculos = obstaculosDe(g, objetos);
  const malha = criarMalha(g, obstaculos);
  const { doNo, tamanhos } = separarRegioes(malha);
  const principal = tamanhos.indexOf(Math.max(...tamanhos));
  /** Diz se o corpo cabe no ponto e dali alcança o resto do piso. */
  const alcancavel = (p: Vetor): boolean =>
    !encontrarColisao(p, obstaculos) && doNo[noMaisProximo(malha, p)] === principal;
  /** Diz se a frente do objeto está livre e se dá para chegar ao lugar de quem o usa. */
  const acessivel = (o: Objeto): boolean => alcancavel(frenteDe(o)) && alcancavel(pontoDeUso(o));
  return { obstaculos, malha, doNo, principal, alcancavel, acessivel };
}
export type Piso = ReturnType<typeof analisarPiso>;

/**
 * Diz se o objeto pode ficar onde está. Ao reposicionar, `objetos` pode incluir
 * a versão antiga dele, reconhecida pelo id e ignorada.
 *
 * Na divisão do piso, só conta como parte o lugar onde o corpo cabe, fora da
 * área dos objetos: o canto ao lado de uma cadeira pode ficar fechado.
 */
export function validarPosicao(objeto: Objeto, objetos: readonly Objeto[], g: Garagem): Validade {
  const piso = areaPiso(g);
  const r = retanguloDe(objeto);
  if (r.x < 0 || r.y < 0 || r.x + r.largura > piso.largura || r.y + r.altura > piso.altura) {
    return 'fora';
  }

  const outros = objetos.filter((o) => o.id !== objeto.id);
  if (g.carro && sobrepoe(r, areaDoCarro(g.carro))) return 'no-carro';
  if (outros.some((o) => sobrepoe(r, retanguloDe(o)))) return 'ocupado';

  const todos = [...outros, objeto];
  const { malha, doNo, principal, acessivel } = analisarPiso(g, todos);
  if (!acessivel(objeto)) return 'sem-acesso';
  if (!outros.every(acessivel)) return 'bloqueia-outro';
  const areas = areasOcupadas(g, todos);
  const dividido = doNo.some(
    (regiao, no) =>
      regiao !== -1 && regiao !== principal && !areas.some((a) => contem(a, posicaoDoNo(malha, no))),
  );
  return dividido ? 'bloqueia-passagem' : 'valido';
}

/** Os outros objetos cuja frente fica sem acesso com `objeto` onde está. */
export function bloqueadosPor(objeto: Objeto, objetos: readonly Objeto[], g: Garagem): Objeto[] {
  const outros = objetos.filter((o) => o.id !== objeto.id);
  const { acessivel } = analisarPiso(g, [...outros, objeto]);
  return outros.filter((o) => !acessivel(o));
}

/**
 * Lugar para um objeto novo: o válido mais perto do personagem, de preferência
 * sem cobri-lo, fora da frente do carro, para não tampá-lo, e de frente para o
 * sul, onde se vê melhor. Se não houver nenhum
 * em toda a garagem, `temLugar` é falso e o objeto fica só perto dele.
 */
export function sugerirLugar(
  novo: Pick<Objeto, 'id' | 'tipo'>,
  personagem: Vetor,
  objetos: readonly Objeto[],
  g: Garagem,
): { objeto: Objeto; temLugar: boolean } {
  const lugares = ROTACOES.flatMap((rotacao) => {
    const { colunas, linhas } = tamanhoDe({ tipo: novo.tipo, rotacao });
    const distancia = (o: Objeto): number => {
      const r = retanguloDe(o);
      const d = Math.hypot(r.x + r.largura / 2 - personagem.x, r.y + r.altura / 2 - personagem.y);
      return encontrarColisao(personagem, [r]) ? d + 1e6 : d;
    };
    return Array.from({ length: (g.colunas - colunas + 1) * (g.linhas - linhas + 1) }, (_, i) => {
      const coluna = i % (g.colunas - colunas + 1);
      const objeto = { ...novo, rotacao, coluna, linha: Math.floor(i / (g.colunas - colunas + 1)) };
      return { objeto, distancia: distancia(objeto) };
    }).sort((a, b) => a.distancia - b.distancia);
  });
  const naFrente = ({ objeto }: { objeto: Objeto }): boolean =>
    g.carro !== null && sobrepoe(retanguloDe(objeto), frenteDoCarro(g.carro, g));
  const serve = ({ objeto }: { objeto: Objeto }): boolean => validarPosicao(objeto, objetos, g) === 'valido';
  const valido = lugares.find((l) => !naFrente(l) && serve(l)) ?? lugares.find((l) => naFrente(l) && serve(l));
  return { objeto: (valido ?? lugares[0]!).objeto, temLugar: valido !== undefined };
}

/**
 * Para onde vai o personagem depois que `posto` ocupou seu lugar: o ponto mais
 * próximo fora da área inteira dos objetos, para ele não parecer dentro de um.
 * Só fica ao lado de uma cadeira se não houver outro lugar, e nunca em um canto
 * fechado. Quem já está livre e longe de `posto` não sai do lugar.
 */
export function posicaoLivre(
  posicao: Vetor,
  posto: Objeto,
  objetos: readonly Objeto[],
  g: Garagem,
): Vetor {
  const { obstaculos, alcancavel } = analisarPiso(g, objetos);
  if (alcancavel(posicao) && !encontrarColisao(posicao, [retanguloDe(posto)])) return { ...posicao };

  const areas = areasOcupadas(g, objetos);
  const piso = areaPiso(g);
  const candidatos = pontosEncostados(posicao, [...obstaculos, ...areas]).filter((p) => contem(piso, p));
  const livre =
    candidatos.find((p) => !encontrarColisao(p, areas) && alcancavel(p)) ??
    candidatos.find(alcancavel);
  return livre ?? { ...posicao };
}

/**
 * Candidatos a posição livre mais próxima de `p`, do mais perto ao mais longe. Ela
 * sempre encosta em um obstáculo, em um ou nos dois eixos. Quem chama descarta os
 * que não servem.
 */
export function pontosEncostados(p: Vetor, obstaculos: readonly Retangulo[]): Vetor[] {
  const xs = [p.x];
  const ys = [p.y];
  for (const o of obstaculos) {
    xs.push(o.x - CORPO.largura / 2, o.x + o.largura + CORPO.largura / 2);
    ys.push(o.y - CORPO.altura / 2, o.y + o.altura + CORPO.altura / 2);
  }
  const distancia = (q: Vetor): number => Math.hypot(q.x - p.x, q.y - p.y);
  return xs
    .flatMap((x) => ys.map((y) => ({ x, y })))
    // No empate, o mais à frente, onde um móvel não o esconde.
    .sort((a, b) => distancia(a) - distancia(b) || b.y - a.y);
}

export function contem(r: Retangulo, p: Vetor): boolean {
  return p.x >= r.x && p.x <= r.x + r.largura && p.y >= r.y && p.y <= r.y + r.altura;
}

function sobrepoe(a: Retangulo, b: Retangulo): boolean {
  return (
    a.x < b.x + b.largura && a.x + a.largura > b.x && a.y < b.y + b.altura && a.y + a.altura > b.y
  );
}
