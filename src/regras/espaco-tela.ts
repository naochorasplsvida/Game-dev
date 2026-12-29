import type { Tela } from './camera';
import { limitar, type Retangulo, type Vetor } from './geometria';

/** Distância até a borda da tela, até a interface fixa e até o móvel. */
const BORDA = 12;
const FOLGA = 8;
const AFASTAMENTO = 10;

const LADOS = ['acima', 'abaixo', 'direita', 'esquerda'] as const;
export type Lado = (typeof LADOS)[number];

export interface Reserva {
  esquerda: number;
  topo: number;
  direita: number;
  base: number;
}

export interface Encaixe extends Vetor {
  /** Nulo quando nenhum lado serve e a posição é a de reserva. */
  lado: Lado | null;
}

function toca(a: Retangulo, b: Retangulo, folga: number): boolean {
  return (
    a.x < b.x + b.largura + folga && a.x + a.largura > b.x - folga &&
    a.y < b.y + b.altura + folga && a.y + a.altura > b.y - folga
  );
}

function livre(r: Retangulo, tela: Tela, ocupados: readonly Retangulo[]): boolean {
  return (
    r.x >= BORDA && r.y >= BORDA &&
    r.x + r.largura <= tela.largura - BORDA && r.y + r.altura <= tela.altura - BORDA &&
    !ocupados.some((o) => toca(r, o, FOLGA))
  );
}

/** Posições de um eixo em que algo de tamanho `t` encosta na borda ou em um ocupado. */
function encostos(eixo: 'x' | 'y', t: number, tela: Tela, ocupados: readonly Retangulo[]): number[] {
  const medida = eixo === 'x' ? 'largura' : 'altura';
  return [
    BORDA,
    tela[medida] - BORDA - t,
    ...ocupados.flatMap((o) => [o[eixo] - FOLGA - t, o[eixo] + o[medida] + FOLGA]),
  ];
}

/**
 * Lugar da HUD contextual ao lado do móvel. Prefere o lado atual, para não
 * pular, e desliza o mínimo ao longo dele. Só cobre `evitar`, o personagem, se
 * não houver outro lugar. Nulo se o móvel estiver fora da tela.
 */
export function encaixarHud(
  movel: Retangulo,
  hud: { largura: number; altura: number },
  tela: Tela,
  ocupados: readonly Retangulo[],
  atual: Lado | null,
  reserva: Reserva,
  evitar?: Retangulo,
): Encaixe | null {
  if (!toca(movel, { x: 0, y: 0, ...tela }, 0)) return null;
  const centro = { x: movel.x + movel.largura / 2, y: movel.y + movel.altura / 2 };
  const acima = movel.y - AFASTAMENTO - hud.altura;
  const lados = atual ? [atual, ...LADOS.filter((l) => l !== atual)] : LADOS;

  for (const obstaculos of evitar ? [[...ocupados, evitar], ocupados] : [ocupados]) {
    for (const lado of lados) {
      const deitado = lado === 'acima' || lado === 'abaixo';
      const eixo = deitado ? 'x' : 'y';
      const t = deitado ? hud.largura : hud.altura;
      const ideal = centro[eixo] - t / 2;
      const fixo = {
        acima,
        abaixo: movel.y + movel.altura + AFASTAMENTO,
        direita: movel.x + movel.largura + AFASTAMENTO,
        esquerda: movel.x - AFASTAMENTO - hud.largura,
      }[lado];
      const lugar = [ideal, ...encostos(eixo, t, tela, obstaculos)]
        .filter((p) => p <= centro[eixo] && p + t >= centro[eixo])
        .sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal))
        .map((p) => (deitado ? { x: p, y: fixo } : { x: fixo, y: p }))
        .find((p) => livre({ ...p, ...hud }, tela, obstaculos));
      if (lugar) return { lado, ...lugar };
    }
  }
  return {
    lado: null,
    x: limitar(centro.x - hud.largura / 2, reserva.esquerda, tela.largura - reserva.direita - hud.largura),
    y: limitar(acima, reserva.topo, tela.altura - reserva.base - hud.altura),
  };
}

/** Menor deslocamento que tira a área da borda e de baixo da interface fixa. */
export function deslocamentoParaMostrar(
  area: Retangulo,
  tela: Tela,
  ocupados: readonly Retangulo[],
): Vetor {
  if (livre(area, tela, ocupados)) return { x: 0, y: 0 };
  const xs = [area.x, ...encostos('x', area.largura, tela, ocupados)];
  const ys = [area.y, ...encostos('y', area.altura, tela, ocupados)];
  const melhor = xs
    .flatMap((x) => ys.map((y) => ({ x: x - area.x, y: y - area.y })))
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
    .find((d) => livre({ ...area, x: area.x + d.x, y: area.y + d.y }, tela, ocupados));
  // Com zoom alto a área pode não caber no espaço livre; nesse caso basta centralizá-la.
  return melhor ?? {
    x: (tela.largura - area.largura) / 2 - area.x,
    y: (tela.altura - area.altura) / 2 - area.y,
  };
}
