import { describe, expect, it } from 'vitest';
import { PRECO_DO_CARRO, areaDoCarro, frenteDoCarro, recusaDeVender, solidoDoCarro, venderCarro } from '../src/regras/carro';
import {
  ROTACOES, analisarPiso, celulasDe, obstaculosDe, pontoDeUso, posicaoLivre, retanguloDe, sugerirLugar, validarPosicao,
  type Objeto,
} from '../src/regras/construcao';
import { CELULA } from '../src/regras/garagem';
import { comprar } from '../src/regras/loja';
import { ModoAndar } from '../src/regras/modo-andar';
import { ModoConstrucao } from '../src/regras/modo-construcao';
import { encontrarColisao, mover } from '../src/regras/movimento';
import { maximoParaPagar, pagar } from '../src/regras/divida';
import { criarPartida } from '../src/regras/partida';
import { encontrarRota } from '../src/regras/rota';

const kit = (coluna: number, linha: number, rotacao: Objeto['rotacao'] = 'sul', id = 1): Objeto =>
  ({ id, tipo: 'kit-basico', coluna, linha, rotacao });
const noCarro = (o: Objeto) => celulasDe(o).some(({ coluna, linha }) => coluna >= 6 && coluna <= 9 && linha <= 4);

describe('carro na garagem', () => {
  it('a partida começa com ele nas colunas 6 a 9 e linhas 0 a 4, e o personagem livre e afastado', () => {
    const { garagem, objetos, personagem } = criarPartida();
    expect(areaDoCarro(garagem.carro!)).toEqual({ x: 192, y: 0, largura: 128, altura: 160 });
    expect(objetos).toEqual([]);
    expect(encontrarColisao(personagem, obstaculosDe(garagem, objetos))).toBeUndefined();
    expect(analisarPiso(garagem, objetos).alcancavel(personagem)).toBe(true);
    expect(personagem.y - areaDoCarro(garagem.carro!).altura).toBeGreaterThanOrEqual(CELULA);
  });

  it('segura quem anda, e a rota passa em volta dele', () => {
    const { garagem } = criarPartida();
    const obstaculos = obstaculosDe(garagem, []);
    expect(solidoDoCarro(garagem.carro!)).toEqual({ x: 209, y: 0, largura: 94, altura: 156 });
    let p = { x: 256, y: 240 };
    for (let i = 0; i < 100; i++) p = mover(p, { x: 0, y: -6 }, obstaculos);
    expect(p).toEqual({ x: 256, y: 160 });

    const piso = analisarPiso(garagem, []);
    const rota = encontrarRota(piso, { x: 100, y: 60 }, { x: 420, y: 60 })!;
    expect(rota.length).toBeGreaterThan(1);
    expect(Math.max(...rota.map(({ y }) => y))).toBeGreaterThanOrEqual(160);
    for (const ponto of rota) expect(encontrarColisao(ponto, obstaculos)).toBeUndefined();
    expect(encontrarRota(piso, { x: 100, y: 60 }, { x: 256, y: 80 })).toBeNull();
  });

  it('nenhum móvel cabe sobre ele, e o motivo é o carro', () => {
    const { garagem } = criarPartida();
    for (const rotacao of ROTACOES) {
      for (let i = 0; i < 160; i++) {
        const o = kit(i % 16, Math.floor(i / 16), rotacao);
        const validade = validarPosicao(o, [], garagem);
        if (validade !== 'fora') expect(validade === 'no-carro', `${rotacao} ${i}`).toBe(noCarro(o));
      }
    }
    // Encostado, só vale se a frente do computador não der para o carro.
    expect(validarPosicao(kit(3, 1), [], garagem)).toBe('valido');
    expect(validarPosicao(kit(4, 1, 'leste'), [], garagem)).toBe('sem-acesso');
  });

  it('a venda paga uma vez só e libera o lugar na hora, sem mexer no resto', () => {
    const partida = criarPartida();
    const antes = structuredClone(partida);
    expect(validarPosicao(kit(7, 1), [], partida.garagem)).toBe('no-carro');
    expect(venderCarro(partida)).toBeNull();
    expect(venderCarro(partida)).toBe('sem-carro');
    expect(partida).toEqual({ ...antes, dinheiro: 1000_00 + PRECO_DO_CARRO, garagem: { ...antes.garagem, carro: null } });
    expect(validarPosicao(kit(7, 1), [], partida.garagem)).toBe('valido');
    expect(encontrarColisao({ x: 256, y: 80 }, obstaculosDe(partida.garagem, []))).toBeUndefined();
    expect(criarPartida().garagem.carro).not.toBeNull();
  });

  it('não se vende depois da falência nem na última chance', () => {
    const falida = { ...criarPartida(), falida: true };
    const ultima = { ...criarPartida(), ultimaChance: { sobra: 0 } };
    for (const partida of [falida, ultima]) {
      const antes = structuredClone(partida);
      expect(venderCarro(partida)).toBe(recusaDeVender(partida));
      expect(partida).toEqual(antes);
      expect(recusaDeVender(partida)).not.toBeNull();
    }
  });

  it('não conta como computador, e com o dinheiro da venda dá para quitar e ainda comprar um', () => {
    const partida = criarPartida();
    expect(maximoParaPagar(partida)).toBe(700_00);
    venderCarro(partida);
    expect(maximoParaPagar(partida)).toBe(1000_00);
    expect(pagar(partida, 1000_00).recusa).toBeNull();
    expect(comprar(partida, 'kit-basico')).toBeNull();
  });

  it('a compra não tampa a frente dele se houver lugar ao lado', () => {
    const { garagem, personagem } = criarPartida();
    const r = retanguloDe(sugerirLugar({ id: 1, tipo: 'kit-basico' }, personagem, [], garagem).objeto);
    const frente = frenteDoCarro(garagem.carro!, garagem);
    expect(frente).toEqual({ x: 192, y: 160, largura: 128, altura: 160 });
    expect(r.x + r.largura <= frente.x || r.x >= frente.x + frente.largura).toBe(true);
    // Sem lado, vale a frente.
    const estreita = { colunas: 4, linhas: 10, carro: { coluna: 0, linha: 0 } };
    expect(sugerirLugar({ id: 1, tipo: 'kit-basico' }, { x: 64, y: 300 }, [], estreita)).toMatchObject({ temLugar: true });
  });

  it('a compra sempre acha lugar fora dele, de qualquer ponto, e o personagem chega ao kit e dá a volta', () => {
    const { garagem } = criarPartida();
    const livre = analisarPiso(garagem, []);
    for (let x = 16; x < 512; x += 32) {
      for (let y = 16; y < 320; y += 32) {
        if (!livre.alcancavel({ x, y })) continue;
        const partida = criarPartida();
        Object.assign(partida.personagem, { x, y });
        comprar(partida, 'kit-basico');
        const modo = new ModoConstrucao(partida);
        modo.colocarCompra();
        expect(modo.estado, `${x},${y}`).toMatchObject({ validade: 'valido', semLugar: false });
        expect(modo.confirmar()).toBe(true);
        const o = partida.objetos[0]!;
        expect(noCarro(o)).toBe(false);
        const piso = analisarPiso(garagem, partida.objetos);
        expect(encontrarRota(piso, partida.personagem, pontoDeUso(o))).not.toBeNull();
        // Os dois lados da garagem e a frente do portão continuam ligados.
        for (const ponto of [{ x: 20, y: 300 }, { x: 490, y: 300 }]) {
          if (piso.alcancavel(ponto)) expect(encontrarRota(piso, partida.personagem, ponto)).not.toBeNull();
        }
      }
    }
  });

  it('com os 5 kits do estoque, cada um acha lugar, com a frente livre', () => {
    const partida = criarPartida();
    partida.dinheiro = 1500_00;
    for (let id = 1; id <= 5; id++) {
      const { objeto, temLugar } = sugerirLugar({ id, tipo: 'kit-basico' }, partida.personagem, partida.objetos, partida.garagem);
      expect(temLugar).toBe(true);
      partida.objetos.push(objeto);
      Object.assign(partida.personagem, posicaoLivre(partida.personagem, objeto, partida.objetos, partida.garagem));
    }
    const { alcancavel } = analisarPiso(partida.garagem, partida.objetos);
    expect(partida.objetos.every((o) => alcancavel(pontoDeUso(o)) && !noCarro(o))).toBe(true);
    expect(alcancavel(partida.personagem)).toBe(true);
  });

  it('quem ficou embaixo de um kit junto ao carro não vai parar dentro dele', () => {
    const { garagem } = criarPartida();
    for (const o of [kit(6, 5), kit(3, 1), kit(10, 1)]) {
      const r = retanguloDe(o);
      const p = posicaoLivre({ x: r.x + r.largura / 2, y: r.y + r.altura / 2 }, o, [o], garagem);
      expect(encontrarColisao(p, [r, areaDoCarro(garagem.carro!)])).toBeUndefined();
      expect(analisarPiso(garagem, [o]).alcancavel(p)).toBe(true);
    }
  });

  it('não é móvel: a construção não o seleciona, e não há como andar até dentro dele', () => {
    const partida = criarPartida();
    const construcao = new ModoConstrucao(partida);
    construcao.alternar();
    for (const id of [0, 1]) construcao.selecionar(id);
    expect(construcao.estado.tipo).toBe('construcao');
    const andar = new ModoAndar(partida);
    andar.escolherPonto({ x: 256, y: 80 });
    expect(andar.estado).toMatchObject({ tipo: 'destino', haCaminho: false });
  });
});
