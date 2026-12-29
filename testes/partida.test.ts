import { expect, it } from 'vitest';
import { validarPosicao } from '../src/regras/construcao';
import { VERSAO_PARTIDA, criarPartida, formatarDinheiro } from '../src/regras/partida';

const semEspacoEspecial = (s: string): string => s.replace(/\s/g, ' ');

it('formata o dinheiro em reais', () => {
  expect(semEspacoEspecial(formatarDinheiro(criarPartida().dinheiro))).toBe('R$ 1.000');
  expect(semEspacoEspecial(formatarDinheiro(12_50))).toBe('R$ 12,50');
});

it('a partida nova sobrevive a JSON e não divide dados com outra', () => {
  const partida = criarPartida();
  expect(JSON.parse(JSON.stringify(partida))).toEqual(partida);
  expect(partida.versao).toBe(VERSAO_PARTIDA);
  partida.objetos.pop();
  partida.garagem.colunas = 99;
  expect(criarPartida().objetos).toHaveLength(1);
  expect(criarPartida().garagem.colunas).toBe(16);
});

it('o kit provisório começa em um lugar permitido', () => {
  const { objetos, garagem } = criarPartida();
  expect(validarPosicao(objetos[0]!, objetos, garagem)).toBe('valido');
});
