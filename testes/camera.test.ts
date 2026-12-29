import { describe, expect, it } from 'vitest';
import {
  aplicarZoom, enquadrar, interpolar, limitarVista, limitesZoom, telaParaMundo,
} from '../src/regras/camera';
import { GARAGEM_INICIAL, areaPiso, areaTotal } from '../src/regras/garagem';

const total = areaTotal(GARAGEM_INICIAL);
const piso = areaPiso(GARAGEM_INICIAL);

describe('enquadrar', () => {
  it.each([
    ['notebook', { largura: 1366, altura: 650 }, { topo: 68, base: 20, lados: 12 }],
    ['full HD', { largura: 1920, altura: 950 }, { topo: 68, base: 20, lados: 12 }],
    ['celular em pé', { largura: 390, altura: 760 }, { topo: 68, base: 176, lados: 12 }],
    ['celular deitado', { largura: 844, altura: 340 }, { topo: 68, base: 20, lados: 12 }],
  ])('mostra a garagem inteira entre as margens: %s', (_nome, tela, margens) => {
    const v = enquadrar(total, tela, margens);
    const a = telaParaMundo(v, { x: margens.lados, y: margens.topo }, tela);
    const b = telaParaMundo(
      v, { x: tela.largura - margens.lados, y: tela.altura - margens.base }, tela,
    );
    const folga = 1e-6;
    expect(a.x).toBeLessThanOrEqual(total.x + folga);
    expect(a.y).toBeLessThanOrEqual(total.y + folga);
    expect(b.x).toBeGreaterThanOrEqual(total.x + total.largura - folga);
    expect(b.y).toBeGreaterThanOrEqual(total.y + total.altura - folga);
  });
});

describe('zoom', () => {
  const tela = { largura: 1000, altura: 600 };
  it('mantém o ponto sob o cursor parado', () => {
    const vista = { x: 200, y: 150, zoom: 1.5 };
    const cursor = { x: 730, y: 120 };
    const antes = telaParaMundo(vista, cursor, tela);
    const depois = telaParaMundo(aplicarZoom(vista, 3.2, cursor, tela), cursor, tela);
    expect(depois.x).toBeCloseTo(antes.x);
    expect(depois.y).toBeCloseTo(antes.y);
  });

  it('respeita os limites e não perde a garagem de vista', () => {
    const limites = limitesZoom(1.4, 1);
    const v = limitarVista({ x: 9999, y: -9999, zoom: 50 }, piso, limites);
    expect(v).toEqual({ x: piso.largura, y: 0, zoom: limites.maximo });
    expect(limitarVista({ x: 0, y: 0, zoom: 0.01 }, piso, limites).zoom).toBe(limites.minimo);
  });

  it('a transição começa e termina exatamente nas vistas dadas', () => {
    const de = { x: 0, y: 10, zoom: 3 };
    const para = { x: 256, y: 120, zoom: 1.4 };
    expect(interpolar(de, para, 0)).toEqual(de);
    const fim = interpolar(de, para, 1);
    expect(fim.x).toBeCloseTo(para.x);
    expect(fim.zoom).toBeCloseTo(para.zoom);
  });
});
