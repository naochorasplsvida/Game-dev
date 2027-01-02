import { expect, it } from 'vitest';
import { VERSAO_PARTIDA, criarPartida, formatarDinheiro, lerDinheiro } from '../src/regras/partida';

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
  partida.garagem.carro!.coluna = 0;
  partida.divida.pago = 1;
  partida.estoque['kit-basico'] = 0;
  expect(criarPartida()).toEqual(original);
});

it('começa com a garagem vazia, o dinheiro do empréstimo e a mesma quantia de dívida', () => {
  expect(criarPartida()).toMatchObject({
    objetos: [], dinheiro: 1000_00, divida: { total: 1000_00, multa: 0, pago: 0, automatico: false },
    compraPendente: null, tempo: 0, falida: false, ultimaChance: null,
  });
});

it('lê valores no formato brasileiro', () => {
  const casos: [string, number][] = [
    ['300', 300_00], ['1.234,56', 1234_56], ['R$ 50', 50_00], ['r$50,5', 50_50], [' R$\u00a01.000 ', 1000_00],
    ['1234,56', 1234_56], ['0,01', 1], ['0', 0], ['0,00', 0], ['007', 7_00], ['12.345.678,90', 12_345_678_90],
    // Em número fracionado, estes perderiam um centavo.
    ['1,15', 1_15], ['8,29', 8_29], ['1.001,13', 1001_13], ['90.071.992.547.409,91', Number.MAX_SAFE_INTEGER],
  ];
  for (const [texto, centavos] of casos) expect(lerDinheiro(texto), texto).toEqual({ centavos });
});

it('recusa, com o motivo, o que não dá para ler com certeza', () => {
  const casos = {
    vazio: ['', '   ', 'R$', 'R$ '],
    ambiguo: [
      '1,234', '300.50', '300.5', '1,234.56', '1.23', '1.2345', '12.34,56', '1234.567', '1.234.56', '1,2,3',
      '300,', ',50', '.50', '1..234',
    ],
    invalido: [
      'abc', '-5', '+5', '50 reais', '1 000', 'US$ 5', '$5', '1e3', '0x10', ',', 'R$ R$ 5', '٣', '12,3a',
      '90.071.992.547.409,92', '9'.repeat(400),
    ],
  };
  for (const [erro, textos] of Object.entries(casos)) {
    for (const texto of textos) expect(lerDinheiro(texto), texto).toEqual({ erro });
  }
});

it('todo valor mostrado na tela é lido de volta igual', () => {
  for (let centavos = 0; centavos < 3000_00; centavos += 7) {
    expect(lerDinheiro(formatarDinheiro(centavos))).toEqual({ centavos });
  }
});
