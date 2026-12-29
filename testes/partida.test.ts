import { expect, it } from 'vitest';
import { criarPartida, formatarDinheiro } from '../src/regras/partida';

const semEspacoEspecial = (s: string): string => s.replace(/\s/g, ' ');

it('formata o dinheiro em reais', () => {
  expect(semEspacoEspecial(formatarDinheiro(criarPartida().dinheiro))).toBe('R$ 1.000');
  expect(semEspacoEspecial(formatarDinheiro(12_50))).toBe('R$ 12,50');
});
