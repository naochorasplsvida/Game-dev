import { describe, expect, it } from 'vitest';
import { TRABALHOS, type IdTrabalho } from '../src/regras/catalogo-trabalhos';
import { pontoDeUso } from '../src/regras/construcao';
import { pagar } from '../src/regras/divida';
import { ModoConstrucao } from '../src/regras/modo-construcao';
import { comprar } from '../src/regras/loja';
import { criarPartida, restante, type Partida } from '../src/regras/partida';
import { Relogio, SEMANA, encerrarPartida, pagarNaUltimaChance, passarTempo, semanaAtual, type Acontecimento } from '../src/regras/relogio';
import {
  aceitar, andamento, pagamentoVencido, pararDeTrabalhar, recusaDeAceitar, recusaDeTrabalhar, trabalhar,
} from '../src/regras/trabalhos';

const MINUTO = 60_000;
const KIT = { id: 1, tipo: 'kit-basico', coluna: 1, linha: 6, rotacao: 'sul' } as const;
const QUITADA = { total: 1000_00, multa: 0, pago: 1000_00, automatico: false };

/** Com computador e o personagem no lugar de trabalhar. */
const iniciar = (mudancas: Partial<Partida> = {}, semente = 0): Partida => ({
  ...criarPartida(semente), objetos: [KIT], personagem: { ...pontoDeUso(KIT), direcao: 'norte' }, ...mudancas,
});
/** Põe um trabalho conhecido na lista e o aceita. */
function comTrabalho(trabalho: IdTrabalho, mudancas: Partial<Partida> = {}): Partida {
  const partida = iniciar(mudancas);
  partida.trabalhos.ofertas.push({ id: 999, trabalho, some: partida.tempo + 5 * MINUTO });
  expect(aceitar(partida, 999)).toBeNull();
  return partida;
}
const daLista = (acontecimentos: Acontecimento[]) => acontecimentos.filter((a) => a.tipo === 'trabalho-novo');
/** Sem as viradas de semana e as ofertas, que não interessam ao resultado. */
const resultados = (acontecimentos: Acontecimento[]) =>
  acontecimentos.filter((a) => a.tipo === 'trabalho-entregue' || a.tipo === 'prazo-vencido');

/** Sorteio repetível entre 0 e 1. */
function sorteio(semente: number): () => number {
  return () => {
    semente = (semente * 1103515245 + 12345) % 2147483648;
    return semente / 2147483648;
  };
}

it('a tabela tem os 15 trabalhos, com as três habilidades em cada faixa', () => {
  const faixas = new Map<string, string[]>();
  for (const { faixa, habilidade, paga, duracao, prazo } of Object.values(TRABALHOS)) {
    faixas.set(faixa, [...(faixas.get(faixa) ?? []), habilidade]);
    expect(Number.isInteger(paga) && Number.isInteger(duracao)).toBe(true);
    expect(duracao).toBeLessThan(prazo * SEMANA);
  }
  expect(Object.keys(TRABALHOS)).toHaveLength(15);
  expect([...faixas.keys()]).toEqual(['facil', 'medio', 'dificil', 'grande']);
  for (const habilidades of faixas.values()) expect(new Set(habilidades).size).toBe(3);
  expect(TRABALHOS['script-corrida']).toMatchObject({ paga: 100_00, duracao: 630_000, prazo: 4 });
});

describe('lista de ofertas', () => {
  it('começa com dois fáceis, igual na mesma semente e diferente em outra', () => {
    expect(criarPartida(7).trabalhos.ofertas).toHaveLength(2);
    expect(criarPartida(7)).toEqual(criarPartida(7));
    expect(criarPartida(7).trabalhos).not.toEqual(criarPartida(8).trabalhos);
  });

  it('respeita intervalo, tempo na lista, máximo e garantia, e depois da semana 8 pode esvaziar', () => {
    const intervalos: number[] = [];
    const duracoes: number[] = [];
    const sorteados: Record<string, number> = {};
    let vazia = 0;
    let maior = 0;
    let avisos = 0;
    for (let semente = 1; semente <= 25; semente++) {
      const partida = iniciar({ divida: { ...QUITADA } }, semente);
      let vistas = new Map(partida.trabalhos.ofertas.map((o) => [o.id, o]));
      let proxima = partida.trabalhos.proximaOferta;
      while (partida.tempo < 30 * SEMANA) {
        const estavaVazia = partida.trabalhos.ofertas.length === 0;
        const novas = daLista(passarTempo(partida, 5000));
        const { ofertas } = partida.trabalhos;
        expect(ofertas.length).toBeLessThanOrEqual(6);
        if (partida.tempo < 8 * SEMANA) expect(ofertas.length).toBeGreaterThanOrEqual(2);
        for (const o of ofertas) {
          expect(TRABALHOS[o.trabalho].faixa).toBe('facil');
          expect(o.some).toBeGreaterThan(partida.tempo);
          if (vistas.has(o.id)) expect(o).toEqual(vistas.get(o.id));
          else {
            sorteados[o.trabalho] = (sorteados[o.trabalho] ?? 0) + 1;
            duracoes.push(o.some - partida.tempo);
          }
        }
        // Só sai da lista quem acabou: ninguém some antes da hora.
        for (const o of vistas.values()) if (o.some > partida.tempo) expect(ofertas).toContainEqual(o);
        if (partida.trabalhos.proximaOferta !== proxima) {
          intervalos.push(partida.trabalhos.proximaOferta - proxima);
          proxima = partida.trabalhos.proximaOferta;
        }
        maior = Math.max(maior, ofertas.length);
        if (ofertas.length === 0) vazia++;
        expect(novas).toHaveLength(estavaVazia && ofertas.length > 0 ? 1 : 0);
        avisos += novas.length;
        vistas = new Map(ofertas.map((o) => [o.id, o]));
      }
    }
    expect(Math.min(...intervalos)).toBeGreaterThanOrEqual(1.5 * MINUTO);
    expect(Math.max(...intervalos)).toBeLessThanOrEqual(5.5 * MINUTO);
    expect(Math.min(...duracoes)).toBeGreaterThanOrEqual(5 * MINUTO - 5000);
    expect(Math.max(...duracoes)).toBeLessThanOrEqual(15 * MINUTO);
    const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length / MINUTO;
    expect(media(intervalos)).toBeCloseTo(3.5, 0);
    expect(media(duracoes)).toBeCloseTo(10, 0);
    // Todos os fáceis, com chances parecidas.
    const total = duracoes.length;
    expect(Object.keys(sorteados)).toHaveLength(6);
    for (const vezes of Object.values(sorteados)) expect(vezes / total).toBeCloseTo(1 / 6, 1);
    expect(maior).toBe(6);
    expect(vazia).toBeGreaterThan(0);
    expect(avisos).toBeGreaterThan(0);
  });

  it('só avisa de trabalho novo quem pode aceitar', () => {
    const nova = (mudancas: Partial<Partida>, aceito = false) => {
      const partida = aceito ? comTrabalho('script-corrida', { tempo: 10 * SEMANA, ...mudancas }) : iniciar({ tempo: 10 * SEMANA, ...mudancas });
      Object.assign(partida.trabalhos, { ofertas: [], proximaOferta: partida.tempo + 5 });
      // Pode vir de outra faixa, que ainda não entra: espera até um fácil.
      const vieram: Acontecimento[] = [];
      while (partida.trabalhos.ofertas.length === 0) vieram.push(...daLista(passarTempo(partida, MINUTO)));
      return vieram;
    };
    expect(nova({ divida: { ...QUITADA } })).toMatchObject([{ tipo: 'trabalho-novo' }]);
    expect(nova({ objetos: [] })).toEqual([]);
    expect(nova({}, true)).toEqual([]);
  });

  it('consultar não sorteia, e aceitar repõe na hora os fáceis garantidos', () => {
    const partida = iniciar();
    const antes = structuredClone(partida);
    const [primeira] = partida.trabalhos.ofertas;
    for (let i = 0; i < 20; i++) [recusaDeAceitar(partida, primeira!.id), andamento(partida), recusaDeTrabalhar(partida, 1)];
    expect(partida).toEqual(antes);
    expect(aceitar(partida, primeira!.id)).toBeNull();
    expect(partida.trabalhos.ofertas).toHaveLength(2);
    expect(partida.trabalhos.ofertas.some((o) => o.id === primeira!.id)).toBe(false);
  });
});

describe('aceitar e trabalhar', () => {
  it('um por vez, com o motivo de cada recusa, e sem mudar nada ao recusar', () => {
    const casos: [Partial<Partida>, string][] = [
      [{ falida: true }, 'falida'], [{ ultimaChance: { sobra: 0 } }, 'ultima-chance'], [{ objetos: [] }, 'sem-computador'],
    ];
    for (const [mudancas, recusa] of casos) {
      const partida = iniciar(mudancas);
      const antes = structuredClone(partida);
      expect(aceitar(partida, partida.trabalhos.ofertas[0]!.id)).toBe(recusa);
      expect(partida).toEqual(antes);
    }
    const partida = iniciar();
    expect(aceitar(partida, 12345)).toBe('fora-da-lista');
    expect(trabalhar(partida, 1)).toBe('sem-trabalho');
    expect(aceitar(partida, partida.trabalhos.ofertas[0]!.id)).toBeNull();
    expect(aceitar(partida, partida.trabalhos.ofertas[0]!.id)).toBe('ocupado');
  });

  it('só no lugar de quem usa aquele computador', () => {
    const partida = comTrabalho('mecanica-luta');
    expect(trabalhar(partida, 2)).toBe('longe');
    partida.personagem.x += 5;
    expect(trabalhar(partida, 1)).toBe('longe');
    partida.personagem.x -= 5;
    expect(trabalhar(partida, 1)).toBeNull();
    expect(andamento(partida)).toMatchObject({ trabalhando: true, pronto: 0, falta: 6 * MINUTO, prazo: 3 * SEMANA, daTempo: true });
  });

  it('parar e continuar retoma do mesmo ponto, e só o prazo corre no meio', () => {
    const partida = comTrabalho('mecanica-luta');
    passarTempo(partida, MINUTO); // aceito e ainda sem trabalhar
    trabalhar(partida, 1);
    passarTempo(partida, 1.5 * MINUTO);
    trabalhar(partida, 1); // repetir não recomeça
    passarTempo(partida, 0.5 * MINUTO);
    expect(andamento(partida)).toMatchObject({ pronto: 33, falta: 4 * MINUTO, prazo: 12 * MINUTO });
    expect([pararDeTrabalhar(partida), pararDeTrabalhar(partida)]).toEqual([true, false]);
    passarTempo(partida, 2 * MINUTO);
    expect(andamento(partida)).toMatchObject({ pronto: 33, falta: 4 * MINUTO, prazo: 10 * MINUTO, trabalhando: false });
    trabalhar(partida, 1);
    expect(resultados(passarTempo(partida, 4 * MINUTO - 1))).toEqual([]);
    expect(partida.dinheiro).toBe(1000_00);
    expect(resultados(passarTempo(partida, 1))).toEqual([{ tipo: 'trabalho-entregue', trabalho: 'mecanica-luta', recebido: 60_00 }]);
    expect(partida.dinheiro).toBe(1060_00);
    expect(andamento(partida)).toBeNull();
    expect(resultados(passarTempo(partida, 10 * SEMANA))).toEqual([]);
  });

  it('a pausa do relógio para o trabalho e o prazo juntos', () => {
    const partida = comTrabalho('mecanica-luta');
    trabalhar(partida, 1);
    const relogio = new Relogio(partida);
    relogio.pausar('janela', true);
    const antes = structuredClone(partida);
    relogio.avancar(4000);
    expect(partida).toEqual(antes);
    relogio.pausar('janela', false);
    relogio.avancar(4000);
    expect(andamento(partida)).toMatchObject({ trabalhando: true, falta: 6 * MINUTO - 4000, prazo: 15 * MINUTO - 4000 });
  });

  it('sair do lugar, mudar o computador ou abrir a construção para, sem perder nada', () => {
    const mudancas: Record<string, (p: Partida) => void> = {
      andou: (p) => { p.personagem.y += 10; },
      moveram: (p) => { p.objetos = [{ ...KIT, coluna: 10 }]; },
      sumiu: (p) => { p.objetos = []; },
      construcao: (p) => new ModoConstrucao(p).alternar(),
      compra: (p) => {
        comprar(p, 'kit-basico');
        new ModoConstrucao(p).colocarCompra();
      },
    };
    for (const [nome, mudar] of Object.entries(mudancas)) {
      const partida = comTrabalho('mecanica-luta');
      trabalhar(partida, 1);
      passarTempo(partida, 2 * MINUTO);
      mudar(partida);
      passarTempo(partida, MINUTO);
      expect(andamento(partida), nome).toMatchObject({ trabalhando: false, falta: 4 * MINUTO, prazo: 12 * MINUTO });
    }
    // Com mais de um computador, o trabalho continua em qualquer um.
    const outro = { ...KIT, id: 2, coluna: 10 };
    const partida = comTrabalho('mecanica-luta', { objetos: [KIT, outro] });
    trabalhar(partida, 1);
    passarTempo(partida, MINUTO);
    Object.assign(partida.personagem, pontoDeUso(outro));
    expect(trabalhar(partida, 2)).toBeNull();
    passarTempo(partida, MINUTO);
    expect(andamento(partida)).toMatchObject({ trabalhando: true, falta: 4 * MINUTO });
  });
});

describe('prazo', () => {
  it('conta do aceite, e paga a parte pronta com desconto', () => {
    const partida = comTrabalho('mecanica-luta', { tempo: 100_000 });
    trabalhar(partida, 1);
    passarTempo(partida, 4.8 * MINUTO); // 80%
    pararDeTrabalhar(partida);
    expect(resultados(passarTempo(partida, 15 * MINUTO - 4.8 * MINUTO - 1))).toEqual([]);
    expect(resultados(passarTempo(partida, 1))).toEqual([{
      tipo: 'prazo-vencido', trabalho: 'mecanica-luta', pronto: 80, combinado: 60_00, faltou: 12_00, desconto: 3_00, recebido: 45_00,
    }]);
    expect(partida.tempo).toBe(100_000 + 15 * MINUTO);
    expect(partida.dinheiro).toBe(1045_00);
    expect(partida.trabalhos.atual).toBeNull();
  });

  it('segue os exemplos do balanceamento, sempre para baixo', () => {
    const casos = [
      [1000_00, 80, 750_00], [100_00, 99, 98_75], [100_00, 80, 75_00], [60_00, 50, 22_50], [96_00, 70, 60_00],
      [45_00, 33, 7_31], [15_00, 77, 10_68], [100_00, 20, 0], [100_00, 0, 0],
    ] as const;
    for (const [paga, porcento, recebe] of casos) expect(pagamentoVencido(paga, porcento * 1000, 100_000)).toBe(recebe);
  });

  it('a conta fecha em qualquer ponto de qualquer trabalho, e nunca paga como o trabalho pronto', () => {
    for (const [id, { paga, duracao, prazo }] of Object.entries(TRABALHOS) as [IdTrabalho, (typeof TRABALHOS)[IdTrabalho]][]) {
      for (let i = 0; i <= 200; i++) {
        const feito = Math.min(duracao - 1, Math.floor((duracao * i) / 200) + (i % 3));
        const partida = comTrabalho(id, { divida: { ...QUITADA } });
        trabalhar(partida, 1);
        passarTempo(partida, feito);
        pararDeTrabalhar(partida);
        const [conta] = resultados(passarTempo(partida, prazo * SEMANA));
        if (conta?.tipo !== 'prazo-vencido') throw new Error(`${id} ${feito}`);
        // Por fora, com inteiros sem limite de tamanho.
        const esperado = (BigInt(paga) * BigInt(Math.max(0, 5 * feito - duracao))) / BigInt(4 * duracao);
        expect(BigInt(conta.recebido)).toBe(esperado);
        expect(conta.combinado - conta.faltou - conta.desconto).toBe(conta.recebido);
        for (const v of [conta.faltou, conta.desconto, conta.recebido]) expect(Number.isInteger(v) && v >= 0).toBe(true);
        expect(conta.pronto).toBeLessThan(100);
        expect(conta.recebido).toBeLessThan(paga);
        expect(partida.dinheiro).toBe(1000_00 + conta.recebido);
      }
    }
  });

  it('ficar pronto no mesmo instante em que o prazo acaba vale como no prazo', () => {
    for (const [atraso, tipo] of [[0, 'trabalho-entregue'], [1, 'prazo-vencido']] as const) {
      const partida = comTrabalho('mecanica-luta');
      passarTempo(partida, 9 * MINUTO + atraso);
      trabalhar(partida, 1);
      expect(andamento(partida)!.daTempo).toBe(atraso === 0);
      expect(resultados(passarTempo(partida, SEMANA * 3)).map((a) => a.tipo)).toEqual([tipo]);
    }
  });
});

describe('trabalho e dívida no mesmo instante', () => {
  /** Entrega 6 minutos depois de aceitar, exatamente no fim da semana. */
  const noFimDa = (semana: number, mudancas: Partial<Partida>, atraso = 0) => {
    const partida = comTrabalho('mecanica-luta', { tempo: semana * SEMANA - 6 * MINUTO + atraso, ...mudancas });
    trabalhar(partida, 1);
    return partida;
  };
  const divida = { total: 1000_00, multa: 0, pago: 0, automatico: true };

  it('o pagamento entra antes do vencimento e evita a multa', () => {
    const partida = noFimDa(12, { dinheiro: 940_00, divida: { ...divida } });
    expect(passarTempo(partida, 6 * MINUTO).filter((a) => a.tipo !== 'trabalho-novo' && !(a.tipo === 'nova-semana' && a.semana < 13))).toEqual([
      { tipo: 'ultima-semana' },
      { tipo: 'trabalho-entregue', trabalho: 'mecanica-luta', recebido: 60_00 },
      { tipo: 'pagamento-automatico', centavos: 1000_00, semana: 12 }, { tipo: 'quitacao' }, { tipo: 'nova-semana', semana: 13 },
    ]);
    expect(partida.dinheiro).toBe(0);
    const tarde = noFimDa(12, { dinheiro: 940_00, divida: { ...divida } }, 1);
    expect(passarTempo(tarde, 6 * MINUTO).map((a) => a.tipo)).toContain('multa');
  });

  it('o do prazo vencido também', () => {
    const partida = comTrabalho('mecanica-luta', { tempo: 9 * SEMANA, dinheiro: 955_00, divida: { ...divida } });
    trabalhar(partida, 1);
    passarTempo(partida, 4.8 * MINUTO);
    pararDeTrabalhar(partida);
    const vieram = passarTempo(partida, 3 * SEMANA).map((a) => a.tipo);
    expect(vieram.slice(vieram.indexOf('prazo-vencido'), vieram.indexOf('prazo-vencido') + 2)).toEqual(['prazo-vencido', 'pagamento-automatico']);
  });

  it('na semana 15 abre a última chance em vez da falência, e o trabalho espera a resposta', () => {
    const partida = noFimDa(15, { dinheiro: 940_00, divida: { ...divida, automatico: false } });
    passarTempo(partida, 6 * MINUTO);
    expect(partida).toMatchObject({ falida: false, ultimaChance: { sobra: 0 }, dinheiro: 1000_00 });

    // Com outro trabalho pela metade, o tempo guardado também o faz andar, depois de pagar.
    const outra = comTrabalho('script-corrida', { tempo: 15 * SEMANA - MINUTO, dinheiro: 1000_00, divida: { ...divida, automatico: false } });
    trabalhar(outra, 1);
    passarTempo(outra, 3 * MINUTO);
    expect(andamento(outra)!.falta).toBe(9.5 * MINUTO);
    const parada = structuredClone(outra);
    expect([aceitar(outra, 1), trabalhar(outra, 1), passarTempo(outra, MINUTO)]).toEqual(['ultima-chance', 'ultima-chance', []]);
    expect(outra).toEqual(parada);
    pagarNaUltimaChance(outra);
    expect(andamento(outra)).toMatchObject({ falta: 7.5 * MINUTO, trabalhando: true });
  });

  it('a falência encerra o trabalho, sem pagamento nem outro aviso', () => {
    const partida = comTrabalho('script-corrida', { tempo: 15 * SEMANA - MINUTO, dinheiro: 0 });
    trabalhar(partida, 1);
    expect(passarTempo(partida, 10 * SEMANA).filter((a) => a.tipo !== 'trabalho-novo')).toEqual([{ tipo: 'falencia', causa: 'prazo' }]);
    expect(partida).toMatchObject({ dinheiro: 0, falida: true, trabalhos: { atual: null } });

    const recusou = comTrabalho('script-corrida', { tempo: 15 * SEMANA - MINUTO });
    passarTempo(recusou, MINUTO);
    encerrarPartida(recusou);
    expect(recusou.trabalhos.atual).toBeNull();
  });
});

it('o resultado não depende de como o tempo é dividido', () => {
  const vezes: Record<string, number> = {};
  for (let semente = 1; semente <= 80; semente++) {
    const ate = sorteio(semente * 31);
    const aos = iniciar({ dinheiro: Math.floor(ate() * 1500_00) }, semente);
    const deUmaVez = structuredClone(aos);
    const vistos: Acontecimento[] = [];
    const juntos: Acontecimento[] = [];
    for (let bloco = 0; bloco < 40; bloco++) {
      const acao = ate();
      const qual = ate();
      for (const partida of [aos, deUmaVez]) {
        const { ofertas } = partida.trabalhos;
        if (acao < 0.4 && ofertas.length > 0) aceitar(partida, ofertas[Math.floor(qual * ofertas.length)]!.id);
        if (acao < 0.7) trabalhar(partida, 1);
        else pararDeTrabalhar(partida);
        if (partida.ultimaChance) (partida === aos ? vistos : juntos).push(...pagarNaUltimaChance(partida).acontecimentos);
      }
      const total = Math.floor(ate() * 2.5 * SEMANA);
      juntos.push(...passarTempo(deUmaVez, total));
      for (let falta = total; falta > 0;) {
        // Na última chance, o resto fica guardado e só corre depois da resposta: passa de uma vez, como no outro.
        const parte = Math.min(falta, 1 + Math.floor(ate() * (ate() < 0.5 ? 5000 : 4 * MINUTO)));
        vistos.push(...passarTempo(aos, parte));
        falta -= parte;
        if (aos.ultimaChance) {
          aos.ultimaChance.sobra += falta;
          break;
        }
      }
      expect(aos).toEqual(deUmaVez);
      expect(juntos).toEqual(vistos);
    }
    for (const { tipo } of juntos) vezes[tipo] = (vezes[tipo] ?? 0) + 1;
  }
  for (const tipo of ['trabalho-entregue', 'prazo-vencido', 'trabalho-novo', 'multa', 'falencia']) expect(vezes[tipo], tipo).toBeGreaterThan(5);
});

it('em partidas longas sorteadas, progresso, prazo e dinheiro batem com uma conta à parte', () => {
  const vezes: Record<string, number> = {};
  const contar = (nome: string) => (vezes[nome] = (vezes[nome] ?? 0) + 1);
  for (let semente = 1; semente <= 250; semente++) {
    const ate = sorteio(semente * 104729);
    const partida = iniciar({ divida: { ...QUITADA } }, semente);
    const relogio = new Relogio(partida);
    // A conta à parte soma trecho por trecho, sem olhar o estado dos trabalhos.
    let agora = 0;
    let dinheiro = 1000_00;
    let aceito: { id: IdTrabalho; feito: number; prazo: number } | null = null;
    let sentado = false;

    const prever = (ms: number): Acontecimento[] => {
      const fim = agora + ms;
      const vieram: Acontecimento[] = [];
      if (aceito) {
        const { paga, duracao } = TRABALHOS[aceito.id];
        const trecho = Math.min(ms, aceito.prazo - agora);
        const feito: number = aceito.feito + (sentado ? trecho : 0);
        if (feito >= duracao) {
          vieram.push({ tipo: 'trabalho-entregue', trabalho: aceito.id, recebido: paga });
          dinheiro += paga;
          aceito = null;
        } else if (fim >= aceito.prazo) {
          const recebido = Math.max(0, Math.floor((paga * (5 * feito - duracao)) / (4 * duracao)));
          const pronto = Math.floor((feito * 100) / duracao);
          const faltou = Math.ceil((paga * (duracao - feito)) / duracao);
          vieram.push({
            tipo: 'prazo-vencido', trabalho: aceito.id, pronto, combinado: paga, faltou, desconto: paga - recebido - faltou, recebido,
          });
          dinheiro += recebido;
          aceito = null;
        } else aceito.feito = feito;
        if (!aceito) sentado = false;
      }
      agora = fim;
      for (const { tipo } of vieram) contar(tipo);
      return vieram;
    };

    for (let passo = 0; passo < 100; passo++) {
      const acao = ate();
      if (acao < 0.2) {
        const { ofertas } = partida.trabalhos;
        const oferta = ofertas[Math.floor(ate() * ofertas.length)];
        const recusa = aceitar(partida, oferta?.id ?? -1);
        aceitar(partida, oferta?.id ?? -1); // toque duplo
        expect(recusa).toBe(aceito ? 'ocupado' : oferta ? null : 'fora-da-lista');
        if (!recusa) aceito = { id: oferta!.trabalho, feito: 0, prazo: agora + TRABALHOS[oferta!.trabalho].prazo * 300_000 };
        contar(recusa ?? 'aceitou');
      } else if (acao < 0.5) {
        const longe = ate() < 0.1;
        if (longe) partida.personagem.x += 40;
        expect(trabalhar(partida, 1)).toBe(aceito ? (longe ? 'longe' : null) : 'sem-trabalho');
        if (longe) sentado = false; // saiu do lugar, e o tempo seguinte já não conta
        else if (aceito) sentado = true;
        if (longe) {
          expect(resultados(passarTempo(partida, 1))).toEqual(prever(1));
          partida.personagem.x -= 40;
        }
      } else if (acao < 0.6) {
        expect(pararDeTrabalhar(partida)).toBe(sentado);
        sentado = false;
      } else if (acao < 0.7) {
        const ms = Math.floor(ate() * 9000);
        expect(resultados(relogio.avancar(ms))).toEqual(prever(Math.min(ms, 5000)));
      } else {
        const ms = Math.floor(ate() * (ate() < 0.2 ? 5 : 1) * SEMANA);
        expect(resultados(passarTempo(partida, ms))).toEqual(prever(ms));
      }
      expect(partida.tempo).toBe(agora);
      expect(partida.dinheiro).toBe(dinheiro);
      const visto = andamento(partida);
      if (!aceito) expect(visto).toBeNull();
      else {
        expect(visto).toMatchObject({
          trabalho: aceito.id, trabalhando: sentado, prazo: aceito.prazo - agora, falta: TRABALHOS[aceito.id].duracao - aceito.feito,
        });
      }
      expect(JSON.parse(JSON.stringify(partida))).toEqual(partida);
    }
  }
  for (const nome of ['trabalho-entregue', 'prazo-vencido', 'aceitou', 'ocupado', 'fora-da-lista']) expect(vezes[nome], nome).toBeGreaterThan(20);
});

/** Semana em que quita quem só faz os fáceis, trabalhando `uso` do tempo. Nulo se não consegue. */
function quitar(semente: number, perfil: { uso: number; inicio: number; pausa: number; melhor?: boolean }): number | null {
  const ate = sorteio(semente);
  const partida = iniciar({ dinheiro: 700_00 }, semente * 7919);
  passarTempo(partida, perfil.inicio * MINUTO);
  while (!partida.falida && !partida.ultimaChance) {
    const { ofertas } = partida.trabalhos;
    const rende = (o: (typeof ofertas)[number]) => {
      const { paga, duracao } = TRABALHOS[o.trabalho];
      return paga / (duracao / perfil.uso + perfil.pausa * MINUTO);
    };
    const oferta = perfil.melhor ? [...ofertas].sort((a, b) => rende(b) - rende(a))[0] : ofertas[Math.floor(ate() * ofertas.length)];
    if (!oferta) {
      passarTempo(partida, 6000);
      continue;
    }
    aceitar(partida, oferta.id);
    while (partida.trabalhos.atual && !partida.falida && !partida.ultimaChance) {
      trabalhar(partida, 1);
      const trecho = Math.ceil(TRABALHOS[oferta.trabalho].duracao / 4);
      passarTempo(partida, trecho);
      if (pararDeTrabalhar(partida) || partida.trabalhos.atual === null) passarTempo(partida, Math.round(trecho * (1 / perfil.uso - 1)));
    }
    const semana = semanaAtual(partida);
    if (pagar(partida, restante(partida.divida)).recusa === null) return semana;
    passarTempo(partida, perfil.pausa * MINUTO);
  }
  return null;
}

it('só com os trabalhos fáceis, a dívida costuma ser quitada entre as semanas 8 e 10', () => {
  const perfil = { uso: 0.85, inicio: 1, pausa: 0.25 };
  const semanas = Array.from({ length: 300 }, (_, i) => quitar(i + 1, perfil));
  const naMeta = semanas.filter((s) => s !== null && s >= 8 && s <= 10).length;
  expect(naMeta / semanas.length).toBeGreaterThan(0.8);
  expect(semanas).not.toContain(null);
  expect(quitar(1, { uso: 0.4, inicio: 5, pausa: 1.5 })).toBeNull();
});
