import { describe, expect, it } from 'vitest';
import { DIRECOES, Orientacao, direcaoDe } from '../src/regras/direcao';
import { GARAGEM_INICIAL, areaPiso, centro, paredes } from '../src/regras/garagem';
import type { Retangulo } from '../src/regras/geometria';
import { CORPO, mover, normalizar } from '../src/regras/movimento';

const solidos = paredes(GARAGEM_INICIAL);
const piso = areaPiso(GARAGEM_INICIAL);
const inicio = centro(GARAGEM_INICIAL);

describe('normalizar', () => {
  it('deixa a diagonal com a mesma velocidade das retas', () => {
    const d = normalizar({ x: 1, y: -1 });
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  });
  it('preserva comandos parciais do joystick e o repouso', () => {
    expect(normalizar({ x: 0.3, y: 0.4 })).toEqual({ x: 0.3, y: 0.4 });
    expect(normalizar({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });
});

describe('mover', () => {
  it('anda livremente no meio da garagem', () => {
    const p = mover(inicio, { x: 10, y: -6 }, solidos);
    expect(p.x).toBeCloseTo(inicio.x + 10);
    expect(p.y).toBeCloseTo(inicio.y - 6);
  });

  it.each([
    ['direita', { x: 5000, y: 0 }, { x: piso.largura - CORPO.largura / 2, y: inicio.y }],
    ['esquerda', { x: -5000, y: 0 }, { x: CORPO.largura / 2, y: inicio.y }],
    ['baixo', { x: 0, y: 5000 }, { x: inicio.x, y: piso.altura - CORPO.altura / 2 }],
    ['cima', { x: 0, y: -5000 }, { x: inicio.x, y: CORPO.altura / 2 }],
  ])('para encostado na parede: %s, mesmo em um salto enorme', (_nome, delta, esperado) => {
    expect(mover(inicio, delta, solidos)).toEqual(esperado);
  });

  it('para nas quatro quinas', () => {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const p = mover(inicio, { x: sx * 3000, y: sy * 3000 }, solidos);
        expect(p.x).toBe(sx < 0 ? CORPO.largura / 2 : piso.largura - CORPO.largura / 2);
        expect(p.y).toBe(sy < 0 ? CORPO.altura / 2 : piso.altura - CORPO.altura / 2);
      }
    }
  });

  it('desliza pela parede ao andar na diagonal', () => {
    const encostado = { x: CORPO.largura / 2, y: 100 };
    expect(mover(encostado, { x: -8, y: 8 }, solidos)).toEqual({ x: encostado.x, y: 108 });
  });

  it('não atravessa um obstáculo fino nem entra nele pelas quinas', () => {
    const fino: Retangulo = { x: 200, y: 40, largura: 4, altura: 200 };
    expect(mover({ x: 150, y: 100 }, { x: 300, y: 0 }, [fino]).x).toBe(200 - CORPO.largura / 2);
    const bloco: Retangulo = { x: 200, y: 200, largura: 32, altura: 32 };
    const p = mover({ x: 180, y: 180 }, { x: 40, y: 40 }, [bloco]);
    const dentro =
      p.x + CORPO.largura / 2 > bloco.x && p.x - CORPO.largura / 2 < bloco.x + 32 &&
      p.y + CORPO.altura / 2 > bloco.y && p.y - CORPO.altura / 2 < bloco.y + 32;
    expect(dentro).toBe(false);
  });

  it('chega ao mesmo lugar em 30 e em 144 FPS', () => {
    const simular = (fps: number) => {
      let p = inicio;
      for (let i = 0; i < fps; i++) p = mover(p, { x: 60 / fps, y: 45 / fps }, solidos);
      return p;
    };
    expect(simular(30).x).toBeCloseTo(simular(144).x);
    expect(simular(30).y).toBeCloseTo(simular(144).y);
  });

  it('acompanha uma garagem ampliada', () => {
    const maior = { colunas: 24, linhas: 14, carro: null };
    const p = mover(centro(maior), { x: 9999, y: 0 }, paredes(maior));
    expect(p.x).toBe(24 * 32 - CORPO.largura / 2);
  });
});

describe('direção', () => {
  it('reconhece as oito direções', () => {
    const obtidas = DIRECOES.map((_, i) => {
      const a = (i * Math.PI) / 4;
      return direcaoDe({ x: Math.cos(a), y: Math.sin(a) });
    });
    expect(obtidas).toEqual([...DIRECOES]);
  });

  it('mantém a diagonal quando as teclas são soltas com pouca diferença', () => {
    const o = new Orientacao();
    o.atualizar({ x: 1, y: 1 }, 0.016);
    o.atualizar({ x: 1, y: 0 }, 0.016);
    o.atualizar({ x: 1, y: 0 }, 0.016);
    expect(o.atualizar({ x: 0, y: 0 }, 0.016)).toBe('sudeste');
  });

  it('vira para o lado quando o jogador continua andando', () => {
    const o = new Orientacao();
    o.atualizar({ x: 1, y: -1 }, 0.016);
    for (let i = 0; i < 6; i++) o.atualizar({ x: 1, y: 0 }, 0.016);
    expect(o.atual).toBe('leste');
  });
});
