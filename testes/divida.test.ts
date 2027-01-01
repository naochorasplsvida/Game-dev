import { describe, expect, it } from 'vitest';
import {
  maximoParaPagar, multaSobre, pagar, recusaDoPagamento,
} from '../src/regras/divida';
import { comprar, concluirCompra, desistirDaCompra, recusaDe } from '../src/regras/loja';
import { criarPartida, restante, type Partida } from '../src/regras/partida';
import {
  Relogio, SEMANA, passarTempo, progressoDaSemana, semanaAtual, type Acontecimento,
} from '../src/regras/relogio';

const KIT = 'kit-basico';
const COMPUTADOR = { id: 1, tipo: KIT, coluna: 5, linha: 3, rotacao: 'sul' } as const;

const iniciar = (mudancas: Partial<Partida> = {}): Partida => ({ ...criarPartida(), ...mudancas });
/** Com computador e dinheiro, para a reserva não entrar na conta. */
const estabelecido = (mudancas: Partial<Partida> = {}): Partida =>
  iniciar({ objetos: [COMPUTADOR], dinheiro: 5000_00, ...mudancas });
const nova = (semana: number): Acontecimento => ({ tipo: 'nova-semana', semana });
const semanas = (de: number, ate: number): Acontecimento[] =>
  Array.from({ length: ate - de + 1 }, (_, i) => nova(de + i));

describe('calendário', () => {
  it('começa na semana 1 e vira a cada 5 minutos exatos', () => {
    expect(SEMANA).toBe(300_000);
    const partida = iniciar();
    expect([semanaAtual(partida), progressoDaSemana(partida)]).toEqual([1, 0]);
    expect(passarTempo(partida, SEMANA - 1)).toEqual([]);
    expect(semanaAtual(partida)).toBe(1);
    expect(passarTempo(partida, 1)).toEqual([nova(2)]);
    expect([semanaAtual(partida), progressoDaSemana(partida)]).toEqual([2, 0]);
    passarTempo(partida, SEMANA / 4);
    expect([semanaAtual(partida), progressoDaSemana(partida)]).toEqual([2, 0.25]);
  });

  it('o relógio entrega os acontecimentos, e nenhum em pausa', () => {
    const partida = iniciar({ tempo: SEMANA - 100 });
    const relogio = new Relogio(partida);
    for (const motivo of ['janela', 'construcao', 'segundo-plano'] as const) {
      relogio.pausar(motivo, true);
      expect(relogio.avancar(500)).toEqual([]);
      relogio.pausar(motivo, false);
    }
    expect(partida.tempo).toBe(SEMANA - 100);
    expect(relogio.avancar(500)).toEqual([nova(2)]);
    expect(partida.tempo).toBe(SEMANA + 400);
  });

  it('o estoque volta na virada da semana, mesmo com a loja já aberta muitas vezes', () => {
    const partida = estabelecido({ estoque: { [KIT]: 0 } });
    passarTempo(partida, 7 * SEMANA - 1);
    expect(partida.estoque[KIT]).toBe(0);
    passarTempo(partida, 1);
    expect(partida.estoque[KIT]).toBe(5);
    partida.estoque[KIT] = 2;
    passarTempo(partida, 7 * SEMANA - 1);
    expect(partida.estoque[KIT]).toBe(2);
    passarTempo(partida, 1);
    expect(partida.estoque[KIT]).toBe(5);
  });
});

describe('prazo da dívida', () => {
  const MULTA = { multa: 50_00, restante: 1050_00 };

  it('avisa, multa, avisa e decreta a falência, uma vez cada, no fim da semana certa', () => {
    const partida = iniciar();
    expect(passarTempo(partida, 11 * SEMANA - 1)).toEqual(semanas(2, 11));
    expect(passarTempo(partida, 1)).toEqual([nova(12), { tipo: 'aviso-multa', multa: 50_00, restante: 1000_00 }]);
    expect(passarTempo(partida, SEMANA - 1)).toEqual([]);
    expect(partida.divida).toEqual({ total: 1000_00, multa: 0, pago: 0 });
    expect(passarTempo(partida, 1)).toEqual([nova(13), { tipo: 'multa', ...MULTA }]);
    expect(partida.divida).toEqual({ total: 1050_00, multa: 50_00, pago: 0 });
    expect(passarTempo(partida, SEMANA)).toEqual([nova(14)]);
    expect(passarTempo(partida, SEMANA)).toEqual([nova(15), { tipo: 'aviso-falencia', restante: 1050_00 }]);
    expect(passarTempo(partida, SEMANA - 1)).toEqual([]);
    expect(partida.falida).toBe(false);
    expect(passarTempo(partida, 1)).toEqual([{ tipo: 'falencia', restante: 1050_00 }]);
    expect(partida.falida).toBe(true);
  });

  it('tudo vencido de uma vez vem na mesma ordem, e o tempo para na falência', () => {
    const partida = iniciar();
    expect(passarTempo(partida, 40 * SEMANA)).toEqual([
      ...semanas(2, 12), { tipo: 'aviso-multa', multa: 50_00, restante: 1000_00 },
      nova(13), { tipo: 'multa', ...MULTA },
      nova(14), nova(15), { tipo: 'aviso-falencia', restante: 1050_00 },
      { tipo: 'falencia', restante: 1050_00 },
    ]);
    expect(partida).toMatchObject({ falida: true, tempo: 15 * SEMANA });
    expect([semanaAtual(partida), progressoDaSemana(partida)]).toEqual([15, 1]);
  });

  it('a multa é 5% do que falta, para cima, em centavos', () => {
    expect([1000_00, 0, 1, 20, 21, 333_33, 999_99].map(multaSobre)).toEqual([50_00, 0, 1, 1, 2, 16_67, 50_00]);
    const partida = estabelecido();
    pagar(partida, 666_67);
    passarTempo(partida, 12 * SEMANA);
    expect(partida.divida).toEqual({ total: 1016_67, multa: 16_67, pago: 666_67 });
    expect(restante(partida.divida)).toBe(350_00);
  });

  it('quitar no último instante evita cada consequência', () => {
    for (const [semana, depois] of [[11, 12], [12, 13], [14, 15], [15, 16]] as const) {
      const partida = estabelecido();
      passarTempo(partida, semana * SEMANA - 1);
      expect(pagar(partida, restante(partida.divida)).acontecimentos).toEqual([{ tipo: 'quitacao' }]);
      expect(passarTempo(partida, 1)).toEqual([nova(depois)]);
      expect(partida.divida.multa).toBe(semana > 12 ? 50_00 : 0);
      expect(passarTempo(partida, 30 * SEMANA)).toEqual(semanas(depois + 1, depois + 30));
      expect(partida.falida).toBe(false);
    }
  });

  it('faltar um centavo ainda é dívida', () => {
    const partida = estabelecido();
    pagar(partida, 999_99);
    passarTempo(partida, 12 * SEMANA);
    expect(partida.divida).toEqual({ total: 1000_01, multa: 1, pago: 999_99 });
    passarTempo(partida, 3 * SEMANA);
    expect(partida.falida).toBe(true);
  });
});

describe('pagar', () => {
  it('desconta do dinheiro e da dívida, e a quitação acontece uma vez só', () => {
    const partida = estabelecido();
    expect(pagar(partida, 250_50)).toEqual({ recusa: null, acontecimentos: [] });
    expect(partida).toMatchObject({ dinheiro: 4749_50, divida: { total: 1000_00, multa: 0, pago: 250_50 } });
    expect(pagar(partida, 749_50)).toEqual({ recusa: null, acontecimentos: [{ tipo: 'quitacao' }] });
    expect(partida).toMatchObject({ dinheiro: 4000_00, divida: { pago: 1000_00 } });
    expect(pagar(partida, 1)).toEqual({ recusa: 'quitada', acontecimentos: [] });
    expect(maximoParaPagar(partida)).toBe(0);
  });

  it('recusa com o motivo e não muda nada', () => {
    const casos: [Partial<Partida>, number, string][] = [
      [{}, 0, 'valor-invalido'],
      [{}, -1, 'valor-invalido'],
      [{}, 10.5, 'valor-invalido'],
      [{}, NaN, 'valor-invalido'],
      [{}, Infinity, 'valor-invalido'],
      [{}, 1000_01, 'acima-do-restante'],
      [{ dinheiro: 100_00 }, 100_01, 'acima-do-saldo'],
      [{ dinheiro: 100_00 }, 2000_00, 'acima-do-saldo'], // passa dos dois: vale o limite menor
      [{ dinheiro: 1500_00 }, 2000_00, 'acima-do-restante'],
      [{ dinheiro: 0 }, 1, 'acima-do-saldo'],
      [{ objetos: [], dinheiro: 1000_00 }, 700_01, 'reserva-do-computador'],
      [{ objetos: [], dinheiro: 1000_00 }, 1000_00, 'reserva-do-computador'],
      [{ objetos: [], dinheiro: 300_00 }, 1, 'reserva-do-computador'],
      [{ falida: true }, 1, 'falida'],
    ];
    for (const [mudancas, valor, motivo] of casos) {
      const partida = estabelecido(mudancas);
      const antes = structuredClone(partida);
      expect(recusaDoPagamento(partida, valor)).toBe(motivo);
      expect(pagar(partida, valor)).toEqual({ recusa: motivo, acontecimentos: [] });
      expect(partida).toEqual(antes);
    }
  });

  it('sem computador, deixa exatamente o preço do kit; com ele, pode gastar tudo', () => {
    const partida = iniciar();
    expect(maximoParaPagar(partida)).toBe(700_00);
    expect(pagar(partida, 700_00).recusa).toBeNull();
    expect(maximoParaPagar(partida)).toBe(0);
    expect(comprar(partida, KIT)).toBeNull();
    concluirCompra(partida, COMPUTADOR);
    partida.dinheiro = 100_00;
    expect(maximoParaPagar(partida)).toBe(100_00);
    expect(pagar(partida, 100_00).recusa).toBeNull();
    expect(partida.dinheiro).toBe(0);
  });

  it('com uma compra sem lugar, pagar tudo e desistir ainda deixa o dinheiro de um computador', () => {
    const partida = iniciar();
    comprar(partida, KIT);
    expect(maximoParaPagar(partida)).toBe(700_00);
    expect(pagar(partida, 700_00).recusa).toBeNull();
    expect(partida.dinheiro).toBe(0);
    desistirDaCompra(partida);
    expect(partida.dinheiro).toBe(300_00);
    expect(comprar(partida, KIT)).toBeNull();
  });

  it('se a compra devolver menos que o preço de hoje, a diferença fica reservada', () => {
    const partida = iniciar({ dinheiro: 200_00, compraPendente: { tipo: KIT, preco: 250_00 } });
    expect(maximoParaPagar(partida)).toBe(150_00);
  });
});

describe('partida falida', () => {
  it('não avança, não compra e não paga', () => {
    const partida = estabelecido();
    passarTempo(partida, 15 * SEMANA);
    const final = structuredClone(partida);
    expect(passarTempo(partida, 20 * SEMANA)).toEqual([]);
    expect(new Relogio(partida).avancar(1000)).toEqual([]);
    expect(recusaDe(partida, KIT)).toBe('falida');
    expect(comprar(partida, KIT)).toBe('falida');
    expect(pagar(partida, 1).recusa).toBe('falida');
    expect(partida).toEqual(final);
  });

  it('devolve antes o dinheiro de uma compra sem lugar', () => {
    const partida = iniciar();
    comprar(partida, KIT);
    passarTempo(partida, 15 * SEMANA);
    expect(partida).toMatchObject({ falida: true, dinheiro: 1000_00, compraPendente: null });
    expect(concluirCompra(partida, COMPUTADOR)).toBe(false);
  });
});

/** Sorteio repetível entre 0 e 1. */
function sorteio(semente: number): () => number {
  return () => {
    semente = (semente * 1103515245 + 12345) % 2147483648;
    return semente / 2147483648;
  };
}

it('o resultado não depende de como o tempo é dividido', () => {
  for (let semente = 1; semente <= 30; semente++) {
    const ate = sorteio(semente);
    const aos = estabelecido({ estoque: { [KIT]: 1 } });
    const pagamento = Math.floor(ate() * 1200_00);
    pagar(aos, pagamento);
    const deUmaVez = structuredClone(aos);
    const total = Math.floor(ate() * 20 * SEMANA);
    const vistos: Acontecimento[] = [];
    for (let falta = total; falta > 0;) {
      const parte = Math.min(falta, 1 + Math.floor(ate() * (ate() < 0.5 ? 5000 : 2 * SEMANA)));
      vistos.push(...passarTempo(aos, parte));
      falta -= parte;
    }
    expect(passarTempo(deUmaVez, total)).toEqual(vistos);
    expect(aos).toEqual(deUmaVez);
  }
});

it('em partidas longas sorteadas, dinheiro, dívida e acontecimentos sempre fecham', () => {
  const vezes: Record<string, number> = {};
  const contar = (nome: string) => (vezes[nome] = (vezes[nome] ?? 0) + 1);
  for (let semente = 1; semente <= 400; semente++) {
    const ate = sorteio(semente * 7919);
    const partida = iniciar();
    const relogio = new Relogio(partida);
    const pausas = { janela: false, construcao: false, 'segundo-plano': false };
    // Contas feitas por fora, sem usar o que está sendo testado.
    let recebido = 1000_00;
    let pago = 0;
    let divida = 1000_00;
    let correu = 0;
    let falida = false;
    const unicos: string[] = [];

    /** O que deveria acontecer até `fim`, olhando só o número de cada semana terminada. */
    const prever = (fim: number): Acontecimento[] => {
      const previstos: Acontecimento[] = [];
      for (let n = Math.floor(correu / 300_000) + 1; n * 300_000 <= fim && !falida; n++) {
        if (n === 15 && divida > pago) {
          falida = true;
          fim = n * 300_000;
          previstos.push({ tipo: 'falencia', restante: divida - pago });
          break;
        }
        previstos.push({ tipo: 'nova-semana', semana: n + 1 });
        if (divida === pago) continue;
        const multa = Math.floor((divida - pago + 19) / 20);
        if (n === 11) previstos.push({ tipo: 'aviso-multa', multa, restante: divida - pago });
        if (n === 12) {
          divida += multa;
          previstos.push({ tipo: 'multa', multa, restante: divida - pago });
        }
        if (n === 14) previstos.push({ tipo: 'aviso-falencia', restante: divida - pago });
      }
      if (fim > correu) correu = fim;
      return previstos;
    };
    const registrar = (lista: Acontecimento[]) => {
      for (const { tipo } of lista) {
        contar(tipo);
        if (tipo !== 'nova-semana') unicos.push(tipo);
      }
    };

    for (let passo = 0; passo < 120; passo++) {
      const antes = structuredClone(partida);
      const acabou = falida;
      const acao = ate();
      if (acao < 0.12) {
        const recusa = comprar(partida, KIT);
        comprar(partida, KIT); // toque duplo
        contar(recusa ? `compra: ${recusa}` : 'comprou');
      } else if (acao < 0.17) {
        if (desistirDaCompra(partida)) contar('desistiu');
      } else if (acao < 0.27) {
        const id = partida.objetos.length + 1;
        if (concluirCompra(partida, { ...COMPUTADOR, id })) contar('colocou');
      } else if (acao < 0.5) {
        const falta = divida - pago;
        const kits = partida.objetos.length;
        // Às vezes perto dos limites, às vezes qualquer valor.
        const base = [falta, partida.dinheiro, partida.dinheiro - 300_00, Math.floor(ate() * 400_00)][Math.floor(ate() * 4)]!;
        const valor = base + Math.floor(ate() * 3) - 1;
        const sobra = partida.dinheiro - valor + (partida.compraPendente ? 300_00 : 0);
        const aceita = !falida && valor > 0 && valor <= falta && valor <= partida.dinheiro
          && (kits > 0 || sobra >= 300_00);
        const { recusa, acontecimentos } = pagar(partida, valor);
        expect(recusa === null, `${recusa} ${valor}`).toBe(aceita);
        contar(recusa ? `pagamento: ${recusa}` : 'pagou');
        if (aceita) pago += valor;
        expect(acontecimentos).toEqual(aceita && valor === falta ? [{ tipo: 'quitacao' }] : []);
        registrar(acontecimentos);
      } else if (acao < 0.58) {
        const motivo = (['janela', 'construcao', 'segundo-plano'] as const)[Math.floor(ate() * 3)]!;
        pausas[motivo] = !pausas[motivo];
        relogio.pausar(motivo, pausas[motivo]);
      } else if (acao < 0.68) {
        if (falida) continue;
        const ganho = Math.floor(ate() * 150_00);
        partida.dinheiro += ganho;
        recebido += ganho;
      } else if (acao < 0.85) {
        // Pelo relógio, com pausa e com o limite por quadro.
        const ms = Math.floor(ate() * 8000);
        const parado = Object.values(pausas).includes(true);
        const previstos = parado || falida ? [] : prever(correu + Math.min(ms, 5000));
        const vieram = relogio.avancar(ms);
        expect(vieram).toEqual(previstos);
        registrar(vieram);
      } else {
        // Salto direto nas regras, às vezes de várias semanas.
        const ms = Math.floor(ate() * (ate() < 0.1 ? 6 : 1.5) * SEMANA);
        const previstos = falida ? [] : prever(correu + ms);
        const vieram = passarTempo(partida, ms);
        expect(vieram).toEqual(previstos);
        registrar(vieram);
      }

      if (acabou) expect(partida).toEqual(antes);
      const kits = partida.objetos.length + (partida.compraPendente ? 1 : 0);
      expect(partida.dinheiro + pago + kits * 300_00).toBe(recebido);
      expect(Number.isSafeInteger(partida.dinheiro) && partida.dinheiro >= 0).toBe(true);
      expect(partida.divida).toEqual({ total: divida, multa: divida - 1000_00, pago });
      expect(partida.tempo).toBe(correu);
      expect(partida.falida).toBe(falida);
      // Nunca sem saída: tem um computador ou como comprar um.
      expect(kits > 0 || partida.dinheiro >= 300_00).toBe(true);
    }
    expect(new Set(unicos).size).toBe(unicos.length);
    expect(falida && unicos.includes('quitacao')).toBe(false);
    if (unicos.includes('multa') && unicos.includes('quitacao')) contar('quitou com multa');
  }
  for (const nome of [
    'aviso-multa', 'multa', 'aviso-falencia', 'falencia', 'quitacao', 'quitou com multa', 'comprou', 'colocou',
    'desistiu', 'pagou', 'pagamento: falida', 'pagamento: quitada', 'pagamento: valor-invalido',
    'pagamento: acima-do-saldo', 'pagamento: acima-do-restante', 'pagamento: reserva-do-computador',
    'compra: falida', 'compra: compra-pendente', 'compra: sem-saldo',
  ]) expect(vezes[nome], nome).toBeGreaterThan(5);
});
