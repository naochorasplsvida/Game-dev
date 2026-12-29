import { describe, expect, it } from 'vitest';
import { ModoConstrucao } from '../src/regras/modo-construcao';
import { criarPartida } from '../src/regras/partida';

function iniciar() {
  const partida = criarPartida();
  partida.objetos = [
    { id: 1, tipo: 'kit-basico', coluna: 1, linha: 1, rotacao: 'sul' },
    { id: 2, tipo: 'kit-basico', coluna: 10, linha: 5, rotacao: 'leste' },
  ];
  const modo = new ModoConstrucao(partida);
  const mover = (id: number) => {
    if (!modo.ativo) modo.alternar();
    modo.selecionar(id);
    modo.comecarAMover();
  };
  return { partida, modo, mover, original: structuredClone(partida) };
}

describe('ModoConstrucao', () => {
  it('fora do modo nada se seleciona nem se move', () => {
    const { partida, modo, original } = iniciar();
    modo.selecionar(1);
    modo.comecarAMover();
    modo.levarPara(5, 5);
    modo.girar();
    expect(modo.confirmar()).toBe(false);
    expect(modo.estado.tipo).toBe('normal');
    expect(partida).toEqual(original);
  });

  it('troca a seleção, ignora um id que não existe e volta um nível por vez', () => {
    const { modo, mover } = iniciar();
    modo.alternar();
    modo.selecionar(1);
    modo.selecionar(2);
    modo.selecionar(77);
    expect(modo.estado).toMatchObject({ tipo: 'selecionado', objeto: { id: 2 } });
    mover(2);
    const niveis = [modo.estado.tipo];
    for (let i = 0; i < 4; i++) {
      modo.voltar();
      niveis.push(modo.estado.tipo);
    }
    expect(niveis).toEqual(['movendo', 'selecionado', 'construcao', 'normal', 'normal']);
  });

  it('cancelar e sair não tocam na partida, por mais que se mova e gire', () => {
    for (const desistir of ['voltar', 'alternar'] as const) {
      const { partida, modo, mover, original } = iniciar();
      mover(1);
      modo.levarPara(6, 4);
      modo.girar();
      modo.levarPara(2, 7);
      modo[desistir]();
      expect(partida).toEqual(original);
      if (desistir === 'voltar') expect(modo.estado).toEqual({ tipo: 'selecionado', objeto: original.objetos[0] });
      else expect(modo.estado.tipo).toBe('normal');
    }
  });

  it('só confirma em posição válida e então ocupa o lugar novo e libera o antigo', () => {
    const { partida, modo, mover, original } = iniciar();
    mover(1);
    modo.levarPara(10, 5);
    expect(modo.estado).toMatchObject({ validade: 'ocupado' });
    expect(modo.confirmar()).toBe(false);
    expect(partida).toEqual(original);
    expect(modo.estado.tipo).toBe('movendo');

    modo.levarPara(5, 1);
    expect(modo.confirmar()).toBe(true);
    expect(partida.objetos[0]).toMatchObject({ id: 1, coluna: 5, linha: 1, rotacao: 'sul' });
    expect(partida.objetos[1]).toEqual(original.objetos[1]);
    expect(modo.estado.tipo).toBe('construcao');

    mover(2);
    modo.levarPara(1, 1);
    expect(modo.estado).toMatchObject({ validade: 'valido' });
  });

  it('passa da parede, mas mantém uma coluna e uma linha no piso, também ao girar', () => {
    const { modo, mover } = iniciar();
    mover(1);
    modo.levarPara(-50, -50);
    expect(modo.estado).toMatchObject({ validade: 'fora', previa: { coluna: -2, linha: -1 } });
    modo.girar();
    expect(modo.estado).toMatchObject({ previa: { coluna: -1, linha: -1, rotacao: 'oeste' } });
    modo.levarPara(50, 50);
    expect(modo.estado).toMatchObject({ previa: { coluna: 15, linha: 9 } });
  });

  it('avisa se mudou de célula', () => {
    const { modo, mover } = iniciar();
    mover(1);
    expect(modo.levarPara(1, 1)).toBe(false);
    expect(modo.levarPara(2, 1)).toBe(true);
  });

  it('afasta o personagem que ficou embaixo e mantém para onde ele olha', () => {
    const { partida, modo, mover } = iniciar();
    partida.personagem.direcao = 'nordeste';
    mover(1);
    modo.levarPara(7, 4); // área de x = 224 a 320 e y = 128 a 192; ele está em 256, 160
    expect(modo.confirmar()).toBe(true);
    // Atrás e na frente ficam à mesma distância; na frente ele não some atrás do monitor.
    expect(partida.personagem).toEqual({ x: 256, y: 196, direcao: 'nordeste' });
  });

  it('também afasta quem ficou no piso vazio ao lado da cadeira', () => {
    const { partida, modo, mover } = iniciar();
    Object.assign(partida.personagem, { x: 240, y: 178 });
    mover(1);
    modo.levarPara(7, 4);
    modo.confirmar();
    expect(partida.personagem).toMatchObject({ x: 240, y: 196 });
  });

  it('não mexe em quem andou até o lado de uma cadeira se o kit dela não mudou de lugar', () => {
    const { partida, modo, mover } = iniciar();
    const aoLado = { x: 50, y: 80 }; // kit 1: mesa até y = 70, cadeira de x = 69 a 91
    Object.assign(partida.personagem, aoLado);
    mover(1);
    modo.confirmar();
    expect(partida.personagem).toMatchObject(aoLado);
    mover(2);
    modo.levarPara(9, 5);
    modo.confirmar();
    expect(partida.personagem).toMatchObject(aoLado);
  });
});
