import { describe, expect, it } from 'vitest';
import {
  ROTACOES, celulasDe, girar, obstaculosDe, pontoDeUso, posicaoLivre, retanguloDe, solidosDe,
  validarPosicao,
  type Objeto, type Rotacao,
} from '../src/regras/construcao';
import { GARAGEM_INICIAL, centro } from '../src/regras/garagem';
import { criarMalha, separarRegioes } from '../src/regras/malha';
import { encontrarColisao, mover } from '../src/regras/movimento';

const G = GARAGEM_INICIAL;
let proximoId = 1;
const kit = (coluna: number, linha: number, rotacao: Rotacao = 'sul'): Objeto => ({
  id: proximoId++, tipo: 'kit-basico', coluna, linha, rotacao,
});

describe('área ocupada', () => {
  it('é de 3 x 2 células de pé e 2 x 3 de lado', () => {
    expect(retanguloDe(kit(4, 3))).toEqual({ x: 128, y: 96, largura: 96, altura: 64 });
    expect(retanguloDe(kit(4, 3, 'norte'))).toEqual({ x: 128, y: 96, largura: 96, altura: 64 });
    expect(retanguloDe(kit(4, 3, 'leste'))).toEqual({ x: 128, y: 96, largura: 64, altura: 96 });
    expect(celulasDe(kit(4, 3, 'oeste'))).toEqual([
      { coluna: 4, linha: 3 }, { coluna: 5, linha: 3 },
      { coluna: 4, linha: 4 }, { coluna: 5, linha: 4 },
      { coluna: 4, linha: 5 }, { coluna: 5, linha: 5 },
    ]);
  });

  it('o ponto de uso fica na célula em frente ao meio, do lado da frente', () => {
    expect(pontoDeUso(kit(4, 3, 'sul'))).toEqual({ x: 176, y: 176 });
    expect(pontoDeUso(kit(4, 3, 'norte'))).toEqual({ x: 176, y: 80 });
    expect(pontoDeUso(kit(4, 3, 'oeste'))).toEqual({ x: 112, y: 144 });
    expect(pontoDeUso(kit(4, 3, 'leste'))).toEqual({ x: 208, y: 144 });
  });
});

describe('girar', () => {
  it('segue sul, oeste, norte, leste e volta exatamente ao começo', () => {
    const inicio = kit(6, 4);
    const giros = [inicio];
    for (let i = 0; i < 4; i++) giros.push(girar(giros.at(-1)!, G));
    expect(giros.map((o) => o.rotacao)).toEqual([...ROTACOES, 'sul']);
    expect(giros.at(-1)).toEqual(inicio);
  });

  it('fica a no máximo meia célula do centro em cada eixo e não sai da garagem ao girar', () => {
    const meio = (o: Objeto) => {
      const r = retanguloDe(o);
      return { x: r.x + r.largura / 2, y: r.y + r.altura / 2 };
    };
    for (const rotacao of ROTACOES) {
      for (let linha = -2; linha <= G.linhas; linha++) {
        for (let coluna = -2; coluna <= G.colunas; coluna++) {
          const antes = kit(coluna, linha, rotacao);
          const depois = girar(antes, G);
          if (validarPosicao(antes, [], G) !== 'fora') {
            expect(validarPosicao(depois, [], G)).not.toBe('fora');
          }
          expect(Math.abs(meio(depois).x - meio(antes).x)).toBeLessThanOrEqual(16);
          expect(Math.abs(meio(depois).y - meio(antes).y)).toBeLessThanOrEqual(16);
        }
      }
    }
  });
});

describe('partes sólidas', () => {
  it('ficam dentro da área ocupada em todas as rotações', () => {
    for (const rotacao of ROTACOES) {
      const o = kit(4, 3, rotacao);
      const area = retanguloDe(o);
      for (const s of solidosDe(o)) {
        expect(s.x).toBeGreaterThanOrEqual(area.x);
        expect(s.y).toBeGreaterThanOrEqual(area.y);
        expect(s.x + s.largura).toBeLessThanOrEqual(area.x + area.largura);
        expect(s.y + s.altura).toBeLessThanOrEqual(area.y + area.altura);
      }
    }
  });

  it('a mesa e a cadeira seguram o personagem, o piso ao lado da cadeira não', () => {
    const solidos = obstaculosDe(G, [kit(8, 4)]); // mesa até y = 166, cadeira de x = 293 a 315
    expect(mover({ x: 100, y: 150 }, { x: 999, y: 0 }, solidos)).toEqual({ x: 256 - 9, y: 150 });
    expect(mover({ x: 100, y: 180 }, { x: 999, y: 0 }, solidos)).toEqual({ x: 293 - 9, y: 180 });
    expect(mover({ x: 304, y: 300 }, { x: 0, y: -999 }, solidos)).toEqual({ x: 304, y: 185 + 4 });
  });

  it('um kit sozinho não deixa nenhum vão sem saída', () => {
    for (const rotacao of ROTACOES) {
      for (let linha = 0; linha < G.linhas; linha++) {
        for (let coluna = 0; coluna < G.colunas; coluna++) {
          const o = kit(coluna, linha, rotacao);
          if (validarPosicao(o, [], G) !== 'valido') continue;
          const { tamanhos } = separarRegioes(criarMalha(G, obstaculosDe(G, [o])));
          expect(tamanhos).toHaveLength(1);
        }
      }
    }
  });
});

describe('validarPosicao', () => {
  it('aceita um lugar livre, mesmo encostado na parede ou em outro kit', () => {
    expect(validarPosicao(kit(6, 4), [], G)).toBe('valido');
    expect(validarPosicao(kit(0, 0), [], G)).toBe('valido');
    expect(validarPosicao(kit(13, 0), [kit(10, 0)], G)).toBe('valido');
  });

  it.each([
    ['esquerda', -1, 4, 'sul'], ['cima', 5, -1, 'sul'], ['direita', 14, 4, 'sul'],
    ['baixo', 5, 9, 'sul'], ['baixo, de lado', 5, 8, 'leste'],
  ] as const)('recusa fora da garagem: %s', (_nome, coluna, linha, rotacao) => {
    expect(validarPosicao(kit(coluna, linha, rotacao), [], G)).toBe('fora');
  });

  it('recusa sobre outro objeto, mas ignora a posição antiga dele mesmo', () => {
    const posto = kit(5, 4);
    expect(validarPosicao(kit(7, 5), [posto], G)).toBe('ocupado');
    expect(validarPosicao({ ...posto, coluna: 6 }, [posto], G)).toBe('valido');
  });

  it('recusa a frente virada para a parede', () => {
    expect(validarPosicao(kit(5, 8, 'sul'), [], G)).toBe('sem-acesso');
    expect(validarPosicao(kit(5, 0, 'norte'), [], G)).toBe('sem-acesso');
    expect(validarPosicao(kit(0, 4, 'oeste'), [], G)).toBe('sem-acesso');
    expect(validarPosicao(kit(14, 4, 'leste'), [], G)).toBe('sem-acesso');
    expect(validarPosicao(kit(5, 7, 'sul'), [], G)).toBe('valido'); // sobra uma célula
  });

  it('recusa bloquear a frente de um computador que já existe', () => {
    const existente = kit(5, 0, 'sul');
    expect(validarPosicao(kit(5, 2, 'sul'), [existente], G)).toBe('sem-acesso');
    expect(validarPosicao(kit(5, 3, 'sul'), [existente], G)).toBe('valido');
    expect(validarPosicao(kit(8, 2, 'sul'), [existente], G)).toBe('valido');
  });

  it('recusa fechar um canto da garagem, mas aceita se sobrar passagem', () => {
    const lateral = kit(0, 2);
    expect(validarPosicao(kit(3, 0, 'leste'), [lateral], G)).toBe('sem-acesso');
    expect(validarPosicao(kit(4, 0, 'leste'), [lateral], G)).toBe('valido');
    // Aqui as áreas se tocam pela quina, mas dá para passar ao lado da cadeira.
    expect(validarPosicao(kit(3, 0, 'sul'), [lateral], G)).toBe('valido');
  });

  it('recusa dividir a garagem em duas', () => {
    const estreita = { colunas: 9, linhas: 5 };
    const parede = kit(3, 0, 'leste');
    expect(validarPosicao(kit(3, 3, 'norte'), [parede], estreita)).toBe('sem-acesso');
    expect(validarPosicao(kit(6, 3, 'norte'), [parede], estreita)).toBe('valido');
  });
});

describe('posicaoLivre', () => {
  it('não mexe em quem já está livre, mesmo encostado', () => {
    const o = kit(6, 4);
    expect(posicaoLivre({ x: 100, y: 50 }, [o], G)).toEqual({ x: 100, y: 50 });
    expect(posicaoLivre({ x: 200, y: 128 - 4 }, [o], G)).toEqual({ x: 200, y: 124 });
  });

  it('sai pelo lado mais perto', () => {
    const o = kit(6, 4); // de 192 a 288 e de 128 a 192
    expect(posicaoLivre({ x: 200, y: 145 }, [o], G)).toEqual({ x: 183, y: 145 });
    expect(posicaoLivre({ x: 200, y: 160 }, [o], G)).toEqual({ x: 200, y: 170 });
    expect(posicaoLivre({ x: 240, y: 180 }, [o], G)).toEqual({ x: 240, y: 189 });
  });

  it('nunca escolhe um canto fechado, mesmo que seja o mais perto', () => {
    // Situação que a validação recusa: o canto de cima à esquerda ficou sem saída.
    const objetos = [kit(0, 2), kit(3, 0, 'leste')];
    expect(posicaoLivre({ x: 50, y: 66 }, objetos, G)).toEqual({ x: 68, y: 106 });
    expect(posicaoLivre({ x: 30, y: 30 }, objetos, G)).not.toEqual({ x: 30, y: 30 });
  });

  it('em qualquer posição válida, sai de dentro, e perto de onde estava', () => {
    const posicoes = [centro(G), { x: 9, y: 316 }, { x: 503, y: 4 }, { x: 9, y: 160 }];
    let testadas = 0;
    for (const rotacao of ROTACOES) {
      for (let linha = 0; linha < G.linhas; linha++) {
        for (let coluna = 0; coluna < G.colunas; coluna++) {
          const o = kit(coluna, linha, rotacao);
          if (validarPosicao(o, [], G) !== 'valido') continue;
          const solidos = obstaculosDe(G, [o]);
          for (const antes of posicoes) {
            if (!encontrarColisao(antes, solidos)) continue;
            const p = posicaoLivre(antes, [o], G);
            testadas++;
            expect(encontrarColisao(p, solidos)).toBeUndefined();
            expect(Math.hypot(p.x - antes.x, p.y - antes.y)).toBeLessThanOrEqual(68);
          }
        }
      }
    }
    expect(testadas).toBeGreaterThan(20);
  });
});
