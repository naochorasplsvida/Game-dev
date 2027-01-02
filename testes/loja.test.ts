import { describe, expect, it } from 'vitest';
import { CATALOGO } from '../src/regras/construcao';
import {
  ESTOQUE_MAXIMO, PRODUTOS, comprar, concluirCompra, desistirDaCompra, recusaDe,
} from '../src/regras/loja';
import { ModoLoja } from '../src/regras/modo-loja';
import { ModoConstrucao } from '../src/regras/modo-construcao';
import { criarPartida, restante, type Partida } from '../src/regras/partida';
import { CICLO_REPOSICAO, QUADRO_MAXIMO, Relogio, SEMANA, passarTempo, semanaDaReposicao } from '../src/regras/relogio';

const KIT = 'kit-basico';
const PRECO = 300_00;

function iniciar(mudancas: Partial<Partida> = {}): Partida {
  return { ...criarPartida(), objetos: [], ...mudancas };
}
/** Para o tempo correr sem multa nem falência, que têm os próprios testes. */
const QUITADA = { total: 1000_00, multa: 0, pago: 1000_00, automatico: false };
const lugar = { id: 1, tipo: KIT, coluna: 5, linha: 3, rotacao: 'sul' } as const;

describe('catálogo da loja', () => {
  it('tem o kit completo por R$ 300, com preços em centavos inteiros', () => {
    expect(PRODUTOS[KIT].preco).toBe(PRECO);
    expect(PRODUTOS[KIT].componentes).toEqual(['Mesa', 'Monitor', 'Mouse', 'Teclado', 'Gabinete', 'Cadeira']);
    expect(CATALOGO[KIT]).toMatchObject({ colunas: 3, linhas: 2 });
    for (const { preco } of Object.values(PRODUTOS)) expect(Number.isSafeInteger(preco) && preco > 0).toBe(true);
  });

  it('todo móvel do jogo está à venda', () => {
    expect(Object.keys(PRODUTOS)).toEqual(Object.keys(CATALOGO));
  });
});

describe('comprar', () => {
  it('desconta uma só vez, mesmo com toque duplo, e deixa o kit à espera do lugar', () => {
    const partida = iniciar();
    expect(comprar(partida, KIT)).toBeNull();
    expect(comprar(partida, KIT)).toBe('compra-pendente');
    expect(partida).toMatchObject({
      dinheiro: 700_00, estoque: { [KIT]: 4 }, compraPendente: { tipo: KIT, preco: PRECO }, objetos: [],
    });
  });

  it('recusa com o motivo e não muda nada', () => {
    const casos = [
      [{ dinheiro: PRECO - 1 }, 'sem-saldo'],
      [{ estoque: { [KIT]: 0 } }, 'sem-estoque'],
      [{ estoque: { [KIT]: 0 }, dinheiro: 0 }, 'sem-estoque'],
      [{ compraPendente: { tipo: KIT, preco: PRECO } }, 'compra-pendente'],
    ] as const;
    for (const [mudancas, motivo] of casos) {
      const partida = iniciar(structuredClone(mudancas) as Partial<Partida>);
      const antes = structuredClone(partida);
      expect(recusaDe(partida, KIT)).toBe(motivo);
      expect(comprar(partida, KIT)).toBe(motivo);
      expect(partida).toEqual(antes);
    }
  });

  it('aceita o dinheiro exato e a última unidade', () => {
    const partida = iniciar({ dinheiro: PRECO, estoque: { [KIT]: 1 } });
    expect(comprar(partida, KIT)).toBeNull();
    expect(partida).toMatchObject({ dinheiro: 0, estoque: { [KIT]: 0 } });
  });
});

describe('desistir e concluir', () => {
  it('desistir devolve dinheiro e unidade, uma só vez, e nada mais', () => {
    const partida = iniciar();
    const antes = structuredClone(partida);
    expect(desistirDaCompra(partida)).toBe(false);
    comprar(partida, KIT);
    expect(desistirDaCompra(partida)).toBe(true);
    expect(desistirDaCompra(partida)).toBe(false);
    expect(partida).toEqual(antes);
  });

  it('devolve o que foi pago, mesmo que o preço tenha mudado', () => {
    const partida = iniciar({ dinheiro: 0, compraPendente: { tipo: KIT, preco: 250_00 } });
    desistirDaCompra(partida);
    expect(partida.dinheiro).toBe(250_00);
  });

  it('com reposição no meio, a devolução não passa do máximo', () => {
    const partida = iniciar();
    comprar(partida, KIT);
    passarTempo(partida, CICLO_REPOSICAO);
    expect(partida.estoque[KIT]).toBe(ESTOQUE_MAXIMO);
    desistirDaCompra(partida);
    expect(partida).toMatchObject({ dinheiro: 1000_00, estoque: { [KIT]: ESTOQUE_MAXIMO } });
  });

  it('concluir acrescenta o móvel uma vez e só se houver compra', () => {
    const partida = iniciar();
    expect(concluirCompra(partida, lugar)).toBe(false);
    comprar(partida, KIT);
    expect(concluirCompra(partida, lugar)).toBe(true);
    expect(concluirCompra(partida, lugar)).toBe(false);
    expect(partida).toMatchObject({ dinheiro: 700_00, compraPendente: null, objetos: [lugar] });
  });
});

describe('ModoLoja', () => {
  it('só compra depois de pedir e confirmar, uma vez, e então fecha', () => {
    const partida = iniciar();
    const loja = new ModoLoja(partida);
    expect([loja.pedir(), loja.confirmar()]).toEqual([false, false]);
    loja.abrir();
    expect(loja.estado).toEqual({ tipo: 'consultando', produto: KIT });
    expect(loja.confirmar()).toBe(false);
    expect([loja.pedir(), loja.pedir()]).toEqual([true, false]);
    loja.abrir(); // já aberta, nada muda
    expect(loja.estado.tipo).toBe('confirmando');
    expect(partida).toEqual(iniciar());
    expect([loja.confirmar(), loja.confirmar()]).toEqual([true, false]);
    expect(loja.aberta).toBe(false);
    expect(partida.dinheiro).toBe(700_00);
  });

  it('volta um nível por vez, e escolher um produto desfaz a confirmação', () => {
    const loja = new ModoLoja(iniciar());
    loja.escolher(KIT);
    expect(loja.aberta).toBe(false);
    loja.abrir();
    loja.pedir();
    loja.escolher(KIT);
    expect(loja.estado.tipo).toBe('consultando');
    loja.pedir();
    loja.voltar();
    expect(loja.estado.tipo).toBe('consultando');
    loja.voltar();
    expect(loja.aberta).toBe(false);
  });

  it('bloqueada, não pede; recusada ao confirmar, volta à consulta sem cobrar', () => {
    const partida = iniciar({ dinheiro: 0 });
    const loja = new ModoLoja(partida);
    loja.abrir();
    expect(loja.pedir()).toBe(false);
    partida.dinheiro = PRECO;
    loja.pedir();
    partida.estoque[KIT] = 0;
    expect(loja.confirmar()).toBe(false);
    expect(loja.estado.tipo).toBe('consultando');
    expect(partida.dinheiro).toBe(PRECO);
  });
});

describe('dívida', () => {
  it('começa em R$ 1.000, separada do dinheiro, e comprar não mexe nela', () => {
    const partida = iniciar();
    comprar(partida, KIT);
    expect(partida.divida).toEqual({ total: 1000_00, multa: 0, pago: 0, automatico: false });
    expect(restante(partida.divida)).toBe(1000_00);
    expect(restante({ total: 1050_00, multa: 50_00, pago: 250_00, automatico: false })).toBe(800_00);
  });
});

describe('reposição', () => {
  it('vem a cada 7 semanas de 5 minutos, nem antes nem depois', () => {
    expect(CICLO_REPOSICAO).toBe(7 * 5 * 60 * 1000);
    const partida = iniciar({ estoque: { [KIT]: 0 } });
    passarTempo(partida, CICLO_REPOSICAO - 1);
    expect(partida).toMatchObject({ estoque: { [KIT]: 0 }, tempo: CICLO_REPOSICAO - 1 });
    passarTempo(partida, 1);
    expect(partida).toMatchObject({ estoque: { [KIT]: 5 }, tempo: CICLO_REPOSICAO });
    expect(semanaDaReposicao(partida)).toBe(15);
  });

  it('vários ciclos de uma vez repõem uma só vez e guardam a sobra', () => {
    const partida = iniciar({ estoque: { [KIT]: 1 }, divida: { ...QUITADA } });
    passarTempo(partida, CICLO_REPOSICAO * 3 + SEMANA);
    expect(partida.estoque[KIT]).toBe(5);
    expect(semanaDaReposicao(partida)).toBe(29);
  });

  it('a semana da reposição é a seguinte ao fim das semanas 7, 14, 21...', () => {
    const na = (tempo: number) => semanaDaReposicao(iniciar({ tempo }));
    expect([0, CICLO_REPOSICAO - 1, CICLO_REPOSICAO, CICLO_REPOSICAO * 2].map(na)).toEqual([8, 8, 15, 22]);
  });

  it('ignora tempo nulo, negativo ou inválido', () => {
    const partida = iniciar();
    for (const ms of [0, -5, NaN, Infinity]) expect(passarTempo(partida, ms)).toEqual([]);
    expect(partida).toEqual(iniciar());
  });
});

describe('Relogio', () => {
  it('só anda sem nenhum motivo de pausa e continua do ponto exato', () => {
    const partida = iniciar();
    const relogio = new Relogio(partida);
    relogio.avancar(1000);
    relogio.pausar('janela', true);
    relogio.pausar('janela', true); // repetir não empilha
    relogio.pausar('construcao', true);
    relogio.avancar(1000);
    relogio.pausar('janela', false);
    relogio.avancar(1000);
    expect(relogio.pausado).toBe(true);
    expect(partida.tempo).toBe(1000);
    relogio.pausar('construcao', false);
    expect(relogio.pausado).toBe(false);
    relogio.avancar(250);
    expect(partida.tempo).toBe(1250);
    relogio.pausar('segundo-plano', true);
    relogio.avancar(250);
    expect(partida.tempo).toBe(1250);
  });

  it('um computador suspenso não vale por horas de jogo', () => {
    const partida = iniciar();
    new Relogio(partida).avancar(3 * 60 * 60 * 1000);
    expect(partida.tempo).toBe(QUADRO_MAXIMO);
  });
});

/** Sorteio repetível entre 0 e 1. */
function sorteio(semente: number): () => number {
  return () => {
    semente = (semente * 1103515245 + 12345) % 2147483648;
    return semente / 2147483648;
  };
}

it('em sequências longas, dinheiro, móveis e estoque sempre fecham', () => {
  const vezes: Record<string, number> = {};
  const contar = (nome: string) => (vezes[nome] = (vezes[nome] ?? 0) + 1);
  for (let semente = 1; semente <= 40; semente++) {
    const ate = sorteio(semente);
    const partida = iniciar({ divida: { ...QUITADA } });
    if (semente % 2) partida.garagem.carro = null; // o piso livre é outro
    const relogio = new Relogio(partida);
    const modo = new ModoConstrucao(partida);
    // Contas feitas por fora, sem usar o que está sendo testado.
    let recebido = 1000_00;
    let correu = 0;
    let vendidosNoCiclo = 0;
    const pausas = { janela: false, construcao: false };

    for (let passo = 0; passo < 250; passo++) {
      const acao = Math.floor(ate() * 8);
      const ciclo = Math.floor(correu / CICLO_REPOSICAO);
      const pendente = partida.compraPendente !== null;
      if (acao === 0) {
        const esperado = pendente ? 'compra-pendente'
          : vendidosNoCiclo === 5 ? 'sem-estoque' : partida.dinheiro < PRECO ? 'sem-saldo' : null;
        expect(comprar(partida, KIT)).toBe(esperado);
        comprar(partida, KIT); // toque duplo
        if (!esperado) vendidosNoCiclo++;
        contar(esperado ?? 'comprou');
      } else if (acao === 1) {
        expect(desistirDaCompra(partida)).toBe(pendente);
        desistirDaCompra(partida);
        if (pendente) vendidosNoCiclo = Math.max(0, vendidosNoCiclo - 1);
        if (pendente) contar('desistiu');
      } else if (acao === 2 || acao === 3) {
        // Pelo modo de construção, que valida o lugar, gira, confirma ou desiste.
        const antes = partida.objetos.length;
        modo.colocarCompra();
        modo.levarPara(Math.floor(ate() * 16), Math.floor(ate() * 10));
        if (ate() < 0.5) modo.girar();
        const confirmou = modo.confirmar();
        modo.confirmar();
        expect(partida.objetos.length).toBe(antes + (confirmou ? 1 : 0));
        if (confirmou) contar('colocou');
        else if (pendente) {
          if (ate() < 0.5) modo.voltar();
          else modo.alternar();
          vendidosNoCiclo = Math.max(0, vendidosNoCiclo - 1);
          contar('desistiu');
        }
        expect(modo.estado.tipo).toBe('normal');
        expect(partida.compraPendente).toBeNull();
      } else if (acao === 4) {
        const motivo = ate() < 0.5 ? 'janela' : 'construcao';
        pausas[motivo] = !pausas[motivo];
        relogio.pausar(motivo, pausas[motivo]);
      } else if (acao === 5) {
        partida.dinheiro += 70_00;
        recebido += 70_00;
      } else {
        const ms = Math.floor(ate() * CICLO_REPOSICAO * 0.4);
        // Quadros de até 5 s, como no jogo.
        for (let falta = ms; falta > 0; falta -= QUADRO_MAXIMO) relogio.avancar(Math.min(falta, QUADRO_MAXIMO));
        if (!pausas.janela && !pausas.construcao) correu += ms;
      }
      if (Math.floor(correu / CICLO_REPOSICAO) > ciclo) {
        vendidosNoCiclo = 0;
        contar('repôs');
      }

      const kits = partida.objetos.length + (partida.compraPendente ? 1 : 0);
      expect(partida.dinheiro + kits * PRECO).toBe(recebido);
      expect(Number.isSafeInteger(partida.dinheiro) && partida.dinheiro >= 0).toBe(true);
      expect(partida.estoque[KIT]).toBe(5 - vendidosNoCiclo);
      expect(partida.tempo).toBe(correu);
      expect(new Set(partida.objetos.map((o) => o.id)).size).toBe(partida.objetos.length);
      expect(partida.divida).toEqual(QUITADA);
    }
  }
  // O sorteio passou por tudo, várias vezes.
  for (const nome of ['comprou', 'colocou', 'desistiu', 'repôs', 'sem-saldo', 'sem-estoque', 'compra-pendente']) {
    expect(vezes[nome], nome).toBeGreaterThan(20);
  }
});
