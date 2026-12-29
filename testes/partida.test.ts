import { expect, it } from 'vitest';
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
  partida.garagem.colunas = 99;
  partida.divida.pago = 1;
  partida.estoque['kit-basico'] = 0;
  expect(criarPartida()).toEqual(original);
});

it('começa com a garagem vazia, o dinheiro do empréstimo e a mesma quantia de dívida', () => {
  expect(criarPartida()).toMatchObject({
    objetos: [], dinheiro: 1000_00, divida: { total: 1000_00, pago: 0 }, compraPendente: null,
  });
});
