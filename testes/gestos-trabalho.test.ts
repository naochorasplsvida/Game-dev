import { expect, it } from 'vitest';
import { GestosTrabalho } from '../src/garagem/gestos-trabalho';
import { sortear } from '../src/regras/sorteio';

/** As colunas que aparecem, de 10 em 10 ms, com quanto tempo cada uma ficou. */
function ver(gestos: GestosTrabalho, ms: number): [number, number][] {
  const vistas: [number, number][] = [];
  for (let t = 0; t < ms; t += 10) {
    const { coluna } = gestos;
    if (vistas.at(-1)?.[0] === coluna) vistas.at(-1)![1] += 10;
    else vistas.push([coluna, 10]);
    gestos.avancar(10);
  }
  return vistas;
}

it('senta, digita e levanta, com as durações de docs/ESTILO-VISUAL.md', () => {
  const gestos = new GestosTrabalho(() => false, () => 0.99);
  expect(gestos.tela).toBeNull();
  expect(ver(gestos, 620)).toEqual([[0, 120], [1, 180], [2, 200], [3, 120]]);
  expect(gestos.tela).toBe(0);
  gestos.levantar();
  expect(ver(gestos, 420)).toEqual([[2, 120], [1, 180], [0, 120]]);
  gestos.levantar();
  expect(gestos.terminou).toBe(true);
  gestos.avancar(5000);
  expect([gestos.coluna, gestos.tela]).toEqual([0, null]);
});

it('quem volta ao trabalho enquanto levantava senta de novo', () => {
  const gestos = new GestosTrabalho(() => false);
  gestos.avancar(3000);
  gestos.levantar();
  gestos.avancar(200);
  gestos.sentar();
  expect(gestos.coluna).toBe(0);
  gestos.avancar(600);
  expect(gestos.coluna).toBeGreaterThanOrEqual(3);
});

it('varia os gestos; o jogo roda com o mouse e o código para enquanto ele pensa', () => {
  const sorte = { semente: 7 };
  const gestos = new GestosTrabalho(() => false, () => sortear(sorte));
  gestos.avancar(600);
  const colunas = new Set<number>();
  let antes = gestos.tela!;
  let colunaAntes = gestos.coluna;
  for (let t = 0; t < 120_000; t += 10) {
    gestos.avancar(10);
    const { coluna } = gestos;
    const tela = gestos.tela!;
    colunas.add(coluna);
    expect(tela >= 8).toBe(coluna === 5 || coluna === 6);
    if (coluna >= 7 && colunaAntes >= 7) expect(tela).toBe(antes);
    [antes, colunaAntes] = [tela, coluna];
  }
  expect([...colunas].sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

it('com menos movimento, só digita, e um quadro longo não o perde', () => {
  const gestos = new GestosTrabalho(() => true, () => 0);
  gestos.avancar(600);
  for (let i = 0; i < 50; i++) {
    gestos.avancar(5000);
    expect([3, 4]).toContain(gestos.coluna);
  }
});
