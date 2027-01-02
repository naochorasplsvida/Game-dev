import { describe, expect, it } from 'vitest';
import {
  ModoDivida, avisoDoVencimento, digitar, faltaAoAutomatico, impedimento, motivoDoValor, paraCampo, somar, type Tecla,
} from '../src/regras/modo-divida';
import { criarPartida, type Partida } from '../src/regras/partida';
import { SEMANA, passarTempo, prazoDaDivida } from '../src/regras/relogio';

const KIT = { id: 1, tipo: 'kit-basico', coluna: 1, linha: 0, rotacao: 'sul' } as const;
/** Sem pedidos novos, que têm testes próprios e acrescentariam acontecimentos. */
const SEM_PEDIDOS = { ...criarPartida().trabalhos, proximaOferta: Number.MAX_SAFE_INTEGER };
const iniciar = (mudancas: Partial<Partida> = {}): Partida =>
  ({ ...criarPartida(), objetos: [KIT], trabalhos: structuredClone(SEM_PEDIDOS), ...mudancas });

describe('janela da dívida', () => {
  it('paga uma parte só depois de confirmar, e volta ao resumo', () => {
    const partida = iniciar();
    const modo = new ModoDivida(partida);
    modo.abrir();
    expect(modo.pagarParte()).toBe(true);
    modo.escrever('300,');
    expect(modo.continuar()).toBe(true);
    expect(modo.estado).toEqual({ tipo: 'confirmando', centavos: 300_00, volta: { tipo: 'valor', texto: '300,' } });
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
      expect(modo.estado).toEqual({ tipo: 'quitado', fim: { semana: 1, automatico: null } });
      modo.voltar();
      modo.abrir();
      expect(modo.estado).toEqual({ tipo: 'quitado', fim: null });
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
    const partida = iniciar({ dinheiro: 1200_00, divida: { total: 1000_00, multa: 0, pago: 370_00, automatico: false } });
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

describe('vencimento', () => {
  const vencer = (mudancas: Partial<Partida> = {}) => {
    const partida = iniciar({ tempo: 11 * SEMANA, ...mudancas });
    const modo = new ModoDivida(partida);
    modo.vencer();
    return { partida, modo };
  };
  const ligada = { total: 1000_00, multa: 0, pago: 0, automatico: true };
  const ultima = (sobra = 0) => {
    const partida = iniciar({ dinheiro: 1050_00 });
    passarTempo(partida, 15 * SEMANA + sobra);
    const modo = new ModoDivida(partida);
    modo.vencer();
    return { partida, modo };
  };

  it('pergunta a quem pode quitar, explica a quem não pode, e só avisa se o automático vai pagar', () => {
    const casos: [Partial<Partida>, ReturnType<typeof avisoDoVencimento>, string][] = [
      [{}, 'pergunta', 'pergunta'],
      [{ dinheiro: 999_99 }, 'consequencia', 'consequencia'],
      [{ objetos: [], dinheiro: 1299_99 }, 'consequencia', 'consequencia'], // a reserva do computador
      [{ dinheiro: 999_99, divida: ligada }, 'consequencia', 'consequencia'],
      [{ divida: ligada }, 'automatico', 'fechada'],
      [{ divida: { ...ligada, pago: 1000_00 } }, null, 'fechada'],
    ];
    for (const [mudancas, aviso, tela] of casos) {
      const { partida, modo } = vencer(mudancas);
      expect([avisoDoVencimento(partida), modo.estado.tipo]).toEqual([aviso, tela]);
    }
  });

  it('X e Esc na pergunta mostram a consequência, e só dali fecham, sem mudar nada', () => {
    for (const sair of ['dispensar', 'voltar', 'recusarPagar'] as const) {
      const { partida, modo } = vencer();
      const antes = structuredClone(partida);
      modo[sair]();
      expect(modo.estado).toEqual({ tipo: 'consequencia', perguntou: true });
      modo[sair === 'recusarPagar' ? 'voltar' : sair]();
      expect(modo.aberta).toBe(false);
      expect(partida).toEqual(antes);
    }
  });

  it('pagar agora passa pela confirmação, que volta à pergunta ou fecha', () => {
    const { partida, modo } = vencer();
    modo.pagarAgora();
    expect(modo.estado).toEqual({ tipo: 'confirmando', centavos: 1000_00, volta: { tipo: 'pergunta' } });
    modo.voltar();
    expect(modo.estado).toEqual({ tipo: 'pergunta' });
    modo.pagarAgora();
    modo.dispensar();
    expect(modo.aberta).toBe(false);
    expect(partida.divida.pago).toBe(0);
    modo.vencer();
    modo.pagarAgora();
    expect(modo.confirmar()).toEqual([{ tipo: 'quitacao' }]);
    expect(modo.estado).toEqual({ tipo: 'quitado', fim: { semana: 12, automatico: null } });
  });

  it('a consequência liga o automático ou leva ao resumo, se algo puder ser pago', () => {
    const { partida, modo } = vencer({ dinheiro: 500_00 });
    modo.aceitarAutomatico();
    expect([modo.aberta, partida.divida.automatico]).toEqual([false, true]);
    modo.vencer();
    expect(modo.irPagar()).toBe(true);
    expect(modo.estado).toEqual({ tipo: 'resumo', pagou: null });
    expect(partida.divida.automatico).toBe(true);
    const semNada = vencer({ dinheiro: 0 }).modo;
    expect(semNada.irPagar()).toBe(false);
    expect(semNada.estado.tipo).toBe('consequencia');
  });

  it('a chave do resumo liga, desliga e mantém o recado do último pagamento', () => {
    const partida = iniciar();
    const modo = new ModoDivida(partida);
    modo.alternarAutomatico(); // fechada
    expect(partida.divida.automatico).toBe(false);
    modo.estado = { tipo: 'resumo', pagou: 300_00 };
    modo.alternarAutomatico();
    expect(partida.divida.automatico).toBe(true);
    expect(modo.estado).toEqual({ tipo: 'resumo', pagou: 300_00 });
    modo.alternarAutomatico();
    expect(partida.divida.automatico).toBe(false);
  });

  it('da última chance só se sai pagando ou confirmando a falência', () => {
    const { partida, modo } = ultima();
    modo.voltar();
    modo.dispensar();
    expect(modo.encerrar()).toEqual([]); // ainda sem a pergunta
    expect(modo.estado).toEqual({ tipo: 'ultima-chance' });
    modo.pagarAgora();
    modo.dispensar();
    expect(modo.estado.tipo).toBe('confirmando');
    modo.voltar();
    modo.recusarPagar();
    modo.dispensar();
    expect(modo.estado).toEqual({ tipo: 'encerrando' });
    modo.voltar();
    expect(modo.estado).toEqual({ tipo: 'ultima-chance' });
    modo.recusarPagar();
    expect(modo.encerrar()).toEqual([{ tipo: 'falencia', causa: 'recusou' }]);
    expect([modo.aberta, partida.falida]).toEqual([false, true]);
    expect(modo.encerrar()).toEqual([]);
  });

  it('quitada na última chance, a dívida acabou na 15, mesmo com semanas a correr', () => {
    const { modo } = ultima(2 * SEMANA);
    modo.pagarAgora();
    expect(modo.confirmar()).toHaveLength(4); // quitação e as semanas 16, 17 e 18
    expect(modo.estado).toEqual({ tipo: 'quitado', fim: { semana: 15, automatico: null } });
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
  expect(em(12, { divida: { total: 1000_00, multa: 0, pago: 1000_00, automatico: false } })).toBeNull();
});

it('o que falta ao automático acompanha o saldo, só na última semana e com ele ligado', () => {
  const divida = { total: 1000_00, multa: 0, pago: 50_00, automatico: true };
  const partida = iniciar({ tempo: 11 * SEMANA, dinheiro: 1200_00, divida });
  expect(faltaAoAutomatico(partida)).toBe(0);
  partida.dinheiro = 900_00;
  expect(faltaAoAutomatico(partida)).toBe(50_00);
  expect(faltaAoAutomatico({ ...partida, tempo: 11 * SEMANA - 1 })).toBeNull();
  expect(faltaAoAutomatico({ ...partida, divida: { ...divida, automatico: false } })).toBeNull();
  expect(faltaAoAutomatico({ ...partida, divida: { ...divida, pago: 1000_00 } })).toBeNull();
  // Sem computador, a reserva dele não conta como saldo.
  expect(faltaAoAutomatico({ ...partida, dinheiro: 1200_00, objetos: [] })).toBe(50_00);
});
