/** Durações em ms de jogo. */
export const MINUTO = 60 * 1000;
export const SEMANA = 5 * MINUTO;

/** "3 min 18 s", "10 min" e "45 s", para cima. */
export function formatarDuracao(ms: number): string {
  const segundos = Math.ceil(ms / 1000);
  const min = Math.floor(segundos / 60);
  const s = segundos % 60;
  return [min > 0 && `${min} min`, (s > 0 || min === 0) && `${s} s`].filter(Boolean).join(' ');
}

export const emSemanas = (n: number): string => `${n} ${n === 1 ? 'semana' : 'semanas'}`;

/** Em semanas inteiras, para cima. Com menos de uma, em minutos. */
export const formatarPrazo = (ms: number): string =>
  (ms < SEMANA ? formatarDuracao(ms) : emSemanas(Math.ceil(ms / SEMANA)));
