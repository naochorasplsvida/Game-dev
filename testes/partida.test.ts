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
  const original = structuredClone(partida);
  partida.objetos.push({ id: 9, tipo: 'kit-basico', coluna: 0, linha: 0, rotacao: 'sul' });
  for (const o of partida.objetos) o.coluna = 99;
  partida.garagem.colunas = 99;
  partida.divida.pago = 1;
  partida.estoque['kit-basico'] = 0;
  expect(criarPartida()).toEqual(original);
});

it('o kit provisório começa em um lugar permitido', () => {
  const { objetos, garagem } = criarPartida();
  expect(validarPosicao(objetos[0]!, objetos, garagem)).toBe('valido');
});
