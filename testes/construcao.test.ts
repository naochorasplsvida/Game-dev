import { describe, expect, it } from 'vitest';
import {
  ROTACOES, celulasDe, girar, obstaculosDe, pontoDeUso, posicaoLivre, retanguloDe, validarPosicao,
  type Objeto, type Rotacao,
} from '../src/regras/construcao';
import { GARAGEM_INICIAL, centro } from '../src/regras/garagem';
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

it('o personagem para encostado no kit', () => {
  const solidos = obstaculosDe(G, [kit(8, 4)]);
  expect(mover({ x: 100, y: 160 }, { x: 999, y: 0 }, solidos)).toEqual({ x: 256 - 9, y: 160 });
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

  it('recusa fechar um canto quando os kits só se tocam pela quina', () => {
    const lateral = kit(0, 2);
    // Pela quina o corpo de 18 x 8 não passa, embora as células se toquem.
    expect(validarPosicao(kit(3, 0), [lateral], G)).toBe('sem-acesso');
    expect(validarPosicao(kit(4, 0), [lateral], G)).toBe('valido');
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
    expect(posicaoLivre({ x: 200, y: 160 }, [o], G)).toEqual({ x: 183, y: 160 });
    expect(posicaoLivre({ x: 240, y: 185 }, [o], G)).toEqual({ x: 240, y: 196 });
  });

  it('nunca escolhe um canto fechado, mesmo que seja o mais perto', () => {
    // Situação que a validação recusa: o canto de cima à esquerda ficou sem saída.
    const objetos = [kit(0, 2), kit(3, 0)];
    const p = posicaoLivre({ x: 48, y: 66 }, objetos, G);
    expect(p).toEqual({ x: 105, y: 68 }); // do outro lado da quina, já no piso aberto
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
