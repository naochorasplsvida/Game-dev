import { limitar, type Retangulo, type Vetor } from './geometria';

/** Ponto do mundo no centro da tela e quantos pixels da tela cada pixel do mundo ocupa. */
export interface Vista extends Vetor {
  zoom: number;
}

export interface Tela {
  largura: number;
  altura: number;
}

export interface Margens {
  topo: number;
  base: number;
  lados: number;
}

export interface LimitesZoom {
  minimo: number;
  maximo: number;
}

/** Vista que mostra a área inteira, centralizada no espaço livre entre as margens. */
export function enquadrar(area: Retangulo, tela: Tela, margens: Margens): Vista {
  const livreX = Math.max(1, tela.largura - margens.lados * 2);
  const livreY = Math.max(1, tela.altura - margens.topo - margens.base);
  const zoom = Math.min(livreX / area.largura, livreY / area.altura);
  return {
    x: area.x + area.largura / 2,
    y: area.y + area.altura / 2 - (margens.topo - margens.base) / 2 / zoom,
    zoom,
  };
}

export function limitesZoom(inicial: number, densidade: number): LimitesZoom {
  return { minimo: inicial * 0.75, maximo: Math.max(inicial * 2, 4 * densidade) };
}

/** Mantém o centro da tela dentro da área, para a garagem nunca sumir de vista. */
export function limitarVista(vista: Vista, area: Retangulo, limites: LimitesZoom): Vista {
  return {
    x: limitar(vista.x, area.x, area.x + area.largura),
    y: limitar(vista.y, area.y, area.y + area.altura),
    zoom: limitar(vista.zoom, limites.minimo, limites.maximo),
  };
}

export function telaParaMundo(vista: Vista, ponto: Vetor, tela: Tela): Vetor {
  return {
    x: vista.x + (ponto.x - tela.largura / 2) / vista.zoom,
    y: vista.y + (ponto.y - tela.altura / 2) / vista.zoom,
  };
}

/** Onde uma área do mundo aparece na tela. */
export function areaNaTela(vista: Vista, area: Retangulo, tela: Tela): Retangulo {
  return {
    x: (area.x - vista.x) * vista.zoom + tela.largura / 2,
    y: (area.y - vista.y) * vista.zoom + tela.altura / 2,
    largura: area.largura * vista.zoom,
    altura: area.altura * vista.zoom,
  };
}

/**
 * Quanto a câmera deve andar ao arrastar algo até a borda da tela: de 0, a
 * `faixa` de distância dela, até 1. `piso` é a área do piso na tela; sem piso
 * escondido daquele lado, não há por que andar.
 */
export function rolagemNaBorda(ponto: Vetor, piso: Retangulo, tela: Tela, faixa: number): Vetor {
  const eixo = (p: number, tamanho: number, inicio: number, fim: number): number => {
    const antes = limitar(1 - p / faixa, 0, 1);
    const depois = limitar(1 - (tamanho - p) / faixa, 0, 1);
    if (antes > 0 && inicio < 0) return -antes;
    return fim > tamanho ? depois : 0;
  };
  return {
    x: eixo(ponto.x, tela.largura, piso.x, piso.x + piso.largura),
    y: eixo(ponto.y, tela.altura, piso.y, piso.y + piso.altura),
  };
}

/** Muda o zoom mantendo parado na tela o ponto do mundo que está sob `ponto`. */
export function aplicarZoom(vista: Vista, zoom: number, ponto: Vetor, tela: Tela): Vista {
  const mundo = telaParaMundo(vista, ponto, tela);
  return {
    x: mundo.x - (ponto.x - tela.largura / 2) / zoom,
    y: mundo.y - (ponto.y - tela.altura / 2) / zoom,
    zoom,
  };
}

/** Transição suave entre duas vistas; `t` vai de 0 a 1. */
export function interpolar(de: Vista, para: Vista, t: number): Vista {
  const s = t * t * (3 - 2 * t);
  return {
    x: de.x + (para.x - de.x) * s,
    y: de.y + (para.y - de.y) * s,
    zoom: de.zoom * (para.zoom / de.zoom) ** s,
  };
}
