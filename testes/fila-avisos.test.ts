import { expect, it } from 'vitest';
import { FilaAvisos, daDivida, type Recado } from '../src/regras/fila-avisos';

const semana = (n: number): Recado => ({ tipo: 'nova-semana', semana: n });
const AVISO: Recado = { tipo: 'automatico-ligado', semana: 12, centavos: 1000_00 };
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
