import { expect, it } from 'vitest';
import { ModoTrabalhos } from '../src/regras/modo-trabalhos';
import { criarPartida } from '../src/regras/partida';
import { SEMANA, formatarDuracao, formatarPrazo } from '../src/regras/tempo';

const KIT = { id: 1, tipo: 'kit-basico' as const, coluna: 1, linha: 0, rotacao: 'sul' as const };

it('a lista leva ao detalhe; aceitar fecha a janela e muda a partida uma vez só', () => {
  const partida = { ...criarPartida(3), objetos: [KIT] };
  const modo = new ModoTrabalhos(partida);
  const [oferta] = partida.trabalhos.ofertas;
  modo.escolher(oferta!.id); // ainda fechada
  modo.verAtual();
  expect([modo.aberta, modo.aceitar()]).toEqual([false, false]);
  modo.abrirLista();
  modo.escolher(999);
  modo.verAtual(); // não há nenhum
  expect(modo.estado.tipo).toBe('lista');
  modo.escolher(oferta!.id);
  modo.voltar();
  expect(modo.estado.tipo).toBe('lista');
  modo.escolher(oferta!.id);
  expect(partida.trabalhos.atual).toBeNull();
  expect(modo.aceitar()).toBe(true);
  expect(partida.trabalhos.atual).toMatchObject({ trabalho: oferta!.trabalho, trabalhando: null });
  expect([modo.aberta, modo.aceitar()]).toEqual([false, false]);

  // Com um em andamento, o outro não é aceito, e a tela continua.
  modo.abrirLista();
  modo.escolher(partida.trabalhos.ofertas[0]!.id);
  const antes = structuredClone(partida);
  expect(modo.aceitar()).toBe(false);
  expect(modo.estado.tipo).toBe('detalhe');
  expect(partida).toEqual(antes);
  modo.voltar();
  modo.verAtual();
  expect(modo.estado.tipo).toBe('atual');
});

it('a conta fecha para a garagem ou leva à lista', () => {
  const modo = new ModoTrabalhos(criarPartida());
  const conta = { trabalho: 'mecanica-luta' as const, pronto: 80, combinado: 60_00, faltou: 12_00, desconto: 3_00, recebido: 45_00 };
  modo.abrirConta(conta);
  expect(modo.estado).toEqual({ tipo: 'conta', conta });
  modo.voltar();
  expect(modo.aberta).toBe(false);
  modo.abrirConta(conta);
  modo.abrirLista();
  expect(modo.estado.tipo).toBe('lista');
});

it('escreve durações para cima, sem partes vazias, e o prazo em semanas inteiras', () => {
  expect([198_000, 197_001, 600_000, 45_000, 1, 0].map(formatarDuracao))
    .toEqual(['3 min 18 s', '3 min 18 s', '10 min', '45 s', '1 s', '0 s']);
  expect([2 * SEMANA, SEMANA + 1, SEMANA, SEMANA - 50_000].map(formatarPrazo))
    .toEqual(['2 semanas', '2 semanas', '1 semana', '4 min 10 s']);
});
