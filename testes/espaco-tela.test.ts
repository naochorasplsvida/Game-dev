import { describe, expect, it } from 'vitest';
import { rolagemNaBorda } from '../src/regras/camera';
import { deslocamentoParaMostrar, encaixarHud } from '../src/regras/espaco-tela';

const tela = { largura: 400, altura: 600 };
const hud = { largura: 200, altura: 56 };
const reserva = { esquerda: 12, topo: 66, direita: 12, base: 218 };
const caixa = (x: number, y: number, largura: number, altura: number) => ({ x, y, largura, altura });

describe('encaixarHud', () => {
  it('fica acima e centralizada quando há espaço', () => {
    expect(encaixarHud(caixa(150, 300, 100, 80), hud, tela, [], null, reserva))
      .toEqual({ lado: 'acima', x: 100, y: 234 });
  });

  it('desliza o mínimo para não sair da tela nem cobrir a interface', () => {
    expect(encaixarHud(caixa(20, 300, 80, 80), hud, tela, [], null, reserva))
      .toEqual({ lado: 'acima', x: 12, y: 234 });
    const dinheiro = caixa(12, 230, 60, 46);
    expect(encaixarHud(caixa(80, 300, 80, 80), hud, tela, [dinheiro], null, reserva))
      .toEqual({ lado: 'acima', x: 80, y: 234 });
  });

  it('usa outro lado quando não cabe acima e fica nele enquanto servir', () => {
    const noAlto = caixa(150, 40, 100, 80);
    expect(encaixarHud(noAlto, hud, tela, [], null, reserva)?.lado).toBe('abaixo');
    const comEspaco = caixa(150, 200, 100, 80);
    expect(encaixarHud(comEspaco, hud, tela, [], 'abaixo', reserva)?.lado).toBe('abaixo');
    expect(encaixarHud(comEspaco, hud, tela, [], null, reserva)?.lado).toBe('acima');
  });

  it('prefere não cobrir o personagem, deslizando ou mudando de lado', () => {
    const alvo = caixa(150, 300, 100, 80);
    const noCanto = caixa(80, 240, 40, 50);
    expect(encaixarHud(alvo, hud, tela, [], null, reserva, noCanto)).toEqual({ lado: 'acima', x: 128, y: 234 });
    const emCima = caixa(180, 240, 40, 50);
    expect(encaixarHud(alvo, hud, tela, [], null, reserva, emCima)?.lado).toBe('abaixo');
    expect(encaixarHud(alvo, hud, tela, [], 'acima', reserva, emCima)?.lado).toBe('abaixo');
  });

  it('cobre o personagem se for o único lugar livre', () => {
    const alvo = caixa(150, 300, 100, 80);
    const embaixo = caixa(0, 380, 400, 220);
    expect(encaixarHud(alvo, hud, tela, [embaixo], null, reserva, caixa(180, 240, 40, 50)))
      .toEqual({ lado: 'acima', x: 100, y: 234 });
  });

  it('com o móvel maior que a tela, fica presa à área livre', () => {
    const p = encaixarHud(caixa(-50, -50, 500, 700), hud, tela, [], 'acima', reserva);
    expect(p).toEqual({ lado: null, x: 100, y: 66 });
  });

  it('some com o móvel fora da tela', () => {
    expect(encaixarHud(caixa(-200, 100, 100, 80), hud, tela, [], null, reserva)).toBeNull();
  });
});

describe('deslocamentoParaMostrar', () => {
  it('é nulo se a área já está à vista e o mínimo se não está', () => {
    expect(deslocamentoParaMostrar(caixa(50, 50, 80, 80), tela, [])).toEqual({ x: 0, y: 0 });
    expect(deslocamentoParaMostrar(caixa(350, 50, 80, 80), tela, [])).toEqual({ x: -42, y: 0 });
    const painel = caixa(12, 460, 240, 128);
    expect(deslocamentoParaMostrar(caixa(50, 400, 80, 80), tela, [painel])).toEqual({ x: 0, y: -28 });
  });
});

describe('rolagemNaBorda', () => {
  const escondido = caixa(-100, -100, 700, 900);
  it('cresce até a borda e só anda para onde há piso escondido', () => {
    expect(rolagemNaBorda({ x: 200, y: 300 }, escondido, tela, 40)).toEqual({ x: 0, y: 0 });
    expect(rolagemNaBorda({ x: 380, y: 300 }, escondido, tela, 40)).toEqual({ x: 0.5, y: 0 });
    expect(rolagemNaBorda({ x: -30, y: 600 }, escondido, tela, 40)).toEqual({ x: -1, y: 1 });
    expect(rolagemNaBorda({ x: 0, y: 600 }, caixa(20, 100, 360, 300), tela, 40)).toEqual({ x: 0, y: 0 });
  });
});
