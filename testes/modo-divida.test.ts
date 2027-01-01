import { describe, expect, it } from 'vitest';
import { ModoDivida, digitar, impedimento, motivoDoValor, paraCampo, somar, type Tecla } from '../src/regras/modo-divida';
import { criarPartida, type Partida } from '../src/regras/partida';
import { SEMANA, prazoDaDivida } from '../src/regras/relogio';

const KIT = { id: 1, tipo: 'kit-basico', coluna: 1, linha: 0, rotacao: 'sul' } as const;
const iniciar = (mudancas: Partial<Partida> = {}): Partida => ({ ...criarPartida(), objetos: [KIT], ...mudancas });

describe('janela da dívida', () => {
  it('paga uma parte só depois de confirmar, e volta ao resumo', () => {
    const partida = iniciar();
    const modo = new ModoDivida(partida);
    modo.abrir();
    expect(modo.pagarParte()).toBe(true);
    modo.escrever('300,');
    expect(modo.continuar()).toBe(true);
    expect(modo.estado).toEqual({ tipo: 'confirmando', centavos: 300_00, texto: '300,' });
    expect(partida.dinheiro).toBe(1000_00);
    expect(modo.confirmar()).toEqual([]);
    expect(modo.estado).toEqual({ tipo: 'resumo', pagou: 300_00 });
    expect(partida).toMatchObject({ dinheiro: 700_00, divida: { pago: 300_00 } });
    expect(modo.confirmar()).toBeNull(); // o segundo toque não paga de novo
    expect(partida.dinheiro).toBe(700_00);
  });

  it('cancelar volta para onde a confirmação começou, com o valor mantido', () => {
    const modo = new ModoDivida(iniciar());
    modo.abrir();
    modo.quitarTudo();
    modo.voltar();
    expect(modo.estado).toEqual({ tipo: 'resumo', pagou: null });
    modo.pagarParte();
    modo.escrever('20');
    modo.continuar();
    modo.voltar();
    expect(modo.estado).toEqual({ tipo: 'valor', texto: '20' });
    modo.voltar();
    modo.voltar();
    expect(modo.aberta).toBe(false);
  });

  it('quitar tudo, ou uma parte igual ao restante, leva à tela de dívida quitada', () => {
    for (const quitar of [
      (m: ModoDivida) => m.quitarTudo(),
      (m: ModoDivida) => { m.pagarParte(); m.escrever('1.000'); m.continuar(); },
    ]) {
      const modo = new ModoDivida(iniciar());
      modo.abrir();
      quitar(modo);
      expect(modo.confirmar()).toEqual([{ tipo: 'quitacao' }]);
      expect(modo.estado).toEqual({ tipo: 'quitado', agora: true });
      modo.voltar();
      modo.abrir();
      expect(modo.estado).toEqual({ tipo: 'quitado', agora: false });
    }
  });

  it('se a regra recusar ao confirmar, volta sem descontar', () => {
    const partida = iniciar();
    const modo = new ModoDivida(partida);
    modo.abrir();
    modo.pagarParte();
    modo.escrever('300');
    modo.continuar();
    partida.dinheiro = 100_00;
    expect(modo.confirmar()).toBeNull();
    expect(modo.estado).toEqual({ tipo: 'valor', texto: '300' });
    expect(partida).toMatchObject({ dinheiro: 100_00, divida: { pago: 0 } });
  });

  it('bloqueado, tira o recado do último pagamento para o motivo aparecer', () => {
    const modo = new ModoDivida(iniciar({ dinheiro: 0 }));
    modo.estado = { tipo: 'resumo', pagou: 300_00 };
    expect(modo.pagarParte()).toBe(false);
    expect(modo.estado).toEqual({ tipo: 'resumo', pagou: null });
  });

  it('diz o motivo de cada valor que não aceita', () => {
    const partida = iniciar({ dinheiro: 1200_00, divida: { total: 1000_00, multa: 0, pago: 370_00 } });
    const motivos = ['', '0', '300.50', '1,234', 'abc', '630,01', '630', '300,'].map((t) => motivoDoValor(partida, t));
    expect(motivos).toEqual(['vazio', 'valor-invalido', 'ambiguo', 'ambiguo', 'invalido', 'acima-do-restante', null, null]);
    expect(motivoDoValor(iniciar({ dinheiro: 500_00 }), '501')).toBe('acima-do-saldo');
    expect(motivoDoValor(iniciar({ objetos: [] }), '701')).toBe('reserva-do-computador');
  });

  it('explica o que impede de quitar', () => {
    const casos: [Partial<Partida>, ReturnType<typeof impedimento>][] = [
      [{}, null],
      [{ dinheiro: 0 }, 'sem-saldo'],
      [{ dinheiro: 0, objetos: [] }, 'sem-saldo'],
      [{ dinheiro: 300_00, objetos: [] }, 'reserva-total'],
      [{ objetos: [] }, 'reserva-parcial'],
      [{ dinheiro: 999_99 }, 'saldo-menor'],
      [{ dinheiro: 1300_00, objetos: [] }, null],
    ];
    for (const [mudancas, esperado] of casos) expect(impedimento(iniciar(mudancas))).toBe(esperado);
  });
});

describe('teclas do jogo', () => {
  const teclar = (inicio: string, ...teclas: Tecla[]) => teclas.reduce(digitar, inicio);

  it('põem os pontos de milhar e ignoram o que não cabe', () => {
    expect(teclar('', '1', '0', '0')).toBe('100');
    expect(teclar('', '1', '2', '3', '4', ',', '5', '0', '9')).toBe('1.234,50');
    expect(teclar('123.456.789', '0')).toBe('123.456.789');
    expect(teclar('', '0', '0', '5')).toBe('5');
    expect(teclar('', ',', '5')).toBe('0,5');
    expect(teclar('1,5', ',')).toBe('1,5');
  });

  it('apagar tira um algarismo por toque', () => {
    const passos = ['1.000,5'];
    while (passos.at(-1)) passos.push(digitar(passos.at(-1)!, 'apagar'));
    expect(passos).toEqual(['1.000,5', '1.000,', '1.000', '100', '10', '1', '']);
    expect(digitar('', 'apagar')).toBe('');
  });

  it('não mudam o valor de um texto escrito no teclado físico', () => {
    expect(digitar('300.50', '1')).toBe('300.501');
    expect(digitar('300.50', 'apagar')).toBe('300.5');
    expect(digitar('abc', 'apagar')).toBe('ab');
  });

  it('somar não passa do que pode ser pago, e ilegível conta como zero', () => {
    const partida = iniciar({ objetos: [] });
    expect(somar(partida, '', 50_00)).toBe('50');
    expect(somar(partida, 'abc', 100_00)).toBe('100');
    expect(somar(partida, '12,34', 50_00)).toBe('62,34');
    expect(somar(partida, '650', 100_00)).toBe('700');
    expect(paraCampo(1_234_05)).toBe('1.234,05');
  });
});

it('o prazo conta a semana em curso e muda depois da multa', () => {
  const em = (semana: number, mudancas: Partial<Partida> = {}) =>
    prazoDaDivida(iniciar({ tempo: (semana - 1) * SEMANA, ...mudancas }));
  expect(em(1)).toEqual({ semana: 12, faltam: 12 });
  expect(em(12)).toEqual({ semana: 12, faltam: 1 });
  expect(em(13)).toEqual({ semana: 15, faltam: 3 });
  expect(em(15)).toEqual({ semana: 15, faltam: 1 });
  expect(em(12, { divida: { total: 1000_00, multa: 0, pago: 1000_00 } })).toBeNull();
});
