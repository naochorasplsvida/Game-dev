import { expect, it } from 'vitest';
import { FilaAvisos, daDivida, type Recado } from '../src/regras/fila-avisos';

const semana = (n: number): Recado => ({ tipo: 'nova-semana', semana: n });
const AVISO: Recado = { tipo: 'automatico-ligado', semana: 12, centavos: 1000_00, falta: 0 };
const MULTA: Recado = { tipo: 'multa', multa: 50_00, restante: 1050_00, falha: null };

it('mostra um por vez, na ordem, cada um pelo seu tempo', () => {
  const fila = new FilaAvisos();
  fila.receber(semana(12));
  fila.receber(AVISO);
  fila.avancar(16);
  expect(fila.atual).toEqual(semana(12));
  fila.avancar(2499);
  expect(fila.atual).toEqual(semana(12));
  fila.avancar(1);
  expect(fila.atual).toEqual(AVISO);
  fila.avancar(60_000, true); // com o ponteiro em cima
  fila.avancar(11_999);
  expect(fila.atual).toEqual(AVISO);
  fila.avancar(1);
  expect(fila.atual).toBeNull();
});

it('o aviso novo toma o lugar do antigo do mesmo assunto, e os outros ficam', () => {
  const fila = new FilaAvisos();
  fila.receber({ tipo: 'emprestimo' });
  fila.receber(semana(12));
  fila.receber(AVISO);
  fila.receber(semana(13));
  fila.receber(MULTA);
  const vistos: unknown[] = [];
  for (fila.avancar(0); fila.atual; fila.avancar(12_000)) vistos.push(fila.atual);
  expect(vistos).toEqual([{ tipo: 'emprestimo' }, semana(13), MULTA]);
});

it('descarta os da dívida, inclusive o da vez, e mantém os outros', () => {
  const fila = new FilaAvisos();
  fila.receber(AVISO);
  fila.avancar(0);
  fila.receber(semana(13));
  fila.descartar(daDivida);
  fila.avancar(0);
  expect(fila.atual).toEqual(semana(13));
  fila.receber(MULTA);
  fila.esvaziar();
  fila.avancar(0);
  expect(fila.atual).toBeNull();
});

it('o ponteiro só segura o aviso enquanto nenhum outro espera', () => {
  const fila = new FilaAvisos();
  fila.receber({ tipo: 'emprestimo' });
  fila.avancar(0);
  fila.avancar(60_000, true);
  expect(fila.atual).toEqual({ tipo: 'emprestimo' });
  fila.receber(semana(13));
  fila.receber(MULTA);
  fila.avancar(12_000, true);
  expect(fila.atual).toEqual(semana(13));
  fila.avancar(2500, true);
  expect(fila.atual).toEqual(MULTA);
});

it('o resultado de um trabalho não se perde com a pergunta do vencimento: vem depois dela', () => {
  const entregue: Recado = { tipo: 'trabalho-entregue', trabalho: 'mecanica-luta', recebido: 60_00 };
  const novo = (oferta: number): Recado => ({ tipo: 'trabalho-novo', oferta, trabalho: 'mecanica-luta' });
  const fila = new FilaAvisos();
  fila.receber(novo(1));
  fila.receber(novo(2));
  fila.avancar(0);
  expect(fila.atual).toEqual(novo(2)); // o novo toma o lugar do que esperava
  fila.receber(entregue);
  fila.receber(semana(12));
  fila.receber({ tipo: 'ultima-semana' });
  const vistos: unknown[] = [];
  for (fila.avancar(0); fila.atual; fila.avancar(12_000)) vistos.push(fila.atual);
  expect(vistos).toEqual([semana(12), { tipo: 'ultima-semana' }, entregue]);
  fila.receber(entregue);
  fila.descartar(daDivida);
  expect(fila.tem('trabalho-entregue')).toBe(true);
});

it('a pergunta do vencimento tira qualquer cartão e só espera o aviso da semana', () => {
  const fila = new FilaAvisos();
  fila.receber({ tipo: 'emprestimo' });
  fila.avancar(0);
  fila.receber(semana(12));
  fila.receber({ tipo: 'ultima-semana' });
  expect(fila.tem('ultima-semana')).toBe(true);
  fila.avancar(0, true);
  expect(fila.atual).toEqual(semana(12));
  fila.avancar(2500, true);
  expect(fila.atual).toEqual({ tipo: 'ultima-semana' });
});
