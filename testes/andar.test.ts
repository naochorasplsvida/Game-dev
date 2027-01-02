import { describe, expect, it } from 'vitest';
import { Caminhada } from '../src/regras/caminhada';
import {
  ROTACOES, analisarPiso, direcaoDeUso, frenteDe, pontoDeUso, validarPosicao, type Objeto, type Piso, type Rotacao,
} from '../src/regras/construcao';
import { GARAGEM_INICIAL, centro } from '../src/regras/garagem';
import type { Vetor } from '../src/regras/geometria';
import { ModoAndar } from '../src/regras/modo-andar';
import { VELOCIDADE, caminhoLivre, encontrarColisao } from '../src/regras/movimento';
import { criarPartida } from '../src/regras/partida';
import { encontrarRota, pontoAlcancavel } from '../src/regras/rota';

const G = GARAGEM_INICIAL;
let proximoId = 1;
const kit = (coluna: number, linha: number, rotacao: Rotacao = 'sul'): Objeto => ({
  id: proximoId++, tipo: 'kit-basico', coluna, linha, rotacao,
});
/** Quatro kits empilhados, que separam o piso em esquerda e direita. */
const muro = () => [kit(7, 0, 'leste'), kit(7, 3, 'leste'), kit(7, 6), kit(7, 8)];

/** Sorteio repetível, para uma falha poder ser refeita. */
function sorteio(semente: number) {
  let s = semente;
  return (limite: number) => ((s = (s * 48271) % 2147483647) / 2147483647) * limite;
}

/** Arranjos válidos de 1 a 6 kits, com dois pontos livres em cada. */
function* arranjos(quantos: number) {
  const ate = sorteio(11);
  for (let i = 0; i < quantos; i++) {
    const objetos: Objeto[] = [];
    for (let k = 0; k <= i % 6; k++) {
      const o = kit(Math.floor(ate(15)), Math.floor(ate(9)), ROTACOES[Math.floor(ate(4))]);
      if (validarPosicao(o, objetos, G) === 'valido') objetos.push(o);
    }
    const piso = analisarPiso(G, objetos);
    const livre = (): Vetor => {
      for (;;) {
        const p = { x: ate(512), y: ate(320) };
        if (!encontrarColisao(p, piso.obstaculos)) return p;
      }
    };
    yield { objetos, piso, de: livre(), ate: livre() };
  }
}

const comprimento = (de: Vetor, rota: readonly Vetor[]) =>
  rota.reduce((soma, p, i) => soma + Math.hypot(p.x - (rota[i - 1] ?? de).x, p.y - (rota[i - 1] ?? de).y), 0);

/** Comprimento do menor caminho possível, que sempre passa pelas quinas dos obstáculos. */
function menorCaminho({ obstaculos }: Piso, de: Vetor, ate: Vetor): number {
  const quinas = obstaculos.flatMap((o) =>
    [o.x - 9, o.x + o.largura + 9].flatMap((x) => [o.y - 4, o.y + o.altura + 4].map((y) => ({ x, y }))));
  const pontos = [de, ate, ...quinas.filter((p) => !encontrarColisao(p, obstaculos))];
  const custo = pontos.map((_, i) => (i === 0 ? 0 : Infinity));
  const abertos = new Set(pontos.keys());
  for (;;) {
    const atual = [...abertos].reduce((a, b) => (custo[b]! < custo[a]! ? b : a));
    if (atual === 1) return custo[1]!;
    abertos.delete(atual);
    const p = pontos[atual]!;
    for (const i of abertos) {
      const novo = custo[atual]! + Math.hypot(pontos[i]!.x - p.x, pontos[i]!.y - p.y);
      if (novo < custo[i]! && caminhoLivre(p, pontos[i]!, obstaculos)) custo[i] = novo;
    }
  }
}

describe('caminhoLivre', () => {
  const caixa = [{ x: 100, y: 100, largura: 40, altura: 40 }]; // o corpo invade de 91 a 149 e de 96 a 144
  it('considera o corpo inteiro em todo o trajeto', () => {
    expect(caminhoLivre({ x: 50, y: 120 }, { x: 200, y: 120 }, caixa)).toBe(false);
    expect(caminhoLivre({ x: 50, y: 97 }, { x: 200, y: 97 }, caixa)).toBe(false); // o centro passa, o corpo não
    expect(caminhoLivre({ x: 80, y: 105 }, { x: 105, y: 90 }, caixa)).toBe(false); // corta a quina
    expect(caminhoLivre({ x: 50, y: 120 }, { x: 80, y: 120 }, caixa)).toBe(true); // a caixa está depois
  });
  it('deixa encostar', () => {
    expect(caminhoLivre({ x: 50, y: 96 }, { x: 200, y: 96 }, caixa)).toBe(true);
    expect(caminhoLivre({ x: 91, y: 50 }, { x: 91, y: 200 }, caixa)).toBe(true);
  });
});

describe('encontrarRota', () => {
  it('vai direto quando nada atrapalha', () => {
    const piso = analisarPiso(G, [kit(1, 0)]);
    expect(encontrarRota(piso, centro(G), { x: 400, y: 281.5 })).toEqual([{ x: 400, y: 281.5 }]);
  });

  it('contorna o kit até o lado da cadeira, nas quatro rotações', () => {
    for (const rotacao of ROTACOES) {
      const o = kit(7, 4, rotacao);
      const piso = analisarPiso(G, [o]);
      const uso = pontoDeUso(o);
      const frente = frenteDe(o);
      const atras = { x: 2 * 256 - frente.x, y: 2 * 160 - frente.y };
      const rota = encontrarRota(piso, atras, uso)!;
      expect(rota.length).toBeGreaterThan(1);
      expect(rota.at(-1)).toEqual(uso);
    }
  });

  it('é nula quando o destino está do outro lado de um muro ou dentro de um móvel', () => {
    const piso = analisarPiso(G, muro());
    expect(encontrarRota(piso, { x: 100, y: 160 }, { x: 400, y: 160 })).toBeNull();
    expect(encontrarRota(piso, { x: 100, y: 160 }, { x: 235, y: 20 })).toBeNull();
    expect(encontrarRota(piso, { x: 100, y: 160 }, { x: 100, y: 300 })).not.toBeNull();
  });

  it('em arranjos sorteados, chega sem invadir nada, com poucos desvios', () => {
    const sobras: number[] = [];
    for (const { piso, de, ate } of arranjos(300)) {
      const rota = encontrarRota(piso, de, ate);
      const destino = pontoAlcancavel(piso, de, ate)!;
      // As duas funções concordam sobre o que dá para alcançar.
      expect(rota !== null).toBe(destino.x === ate.x && destino.y === ate.y);
      if (!rota) continue;
      expect(rota.at(-1)).toEqual(ate);
      rota.forEach((p, i) => expect(caminhoLivre(rota[i - 1] ?? de, p, piso.obstaculos)).toBe(true));
      // Nenhum ponto sobra: tirar um deles faria a reta bater em algo.
      rota.slice(0, -1).forEach((_, i) =>
        expect(caminhoLivre(rota[i - 1] ?? de, rota[i + 1]!, piso.obstaculos)).toBe(false));
      if (rota.length > 1) sobras.push(comprimento(de, rota) / menorCaminho(piso, de, ate));
      expect(rota.length).toBeLessThanOrEqual(8);
    }
    expect(sobras.length).toBeGreaterThan(50);
    // Quase o menor caminho possível: a malha só custa um pequeno desvio perto das quinas.
    expect(Math.max(...sobras)).toBeLessThan(1.1);
  });
});

describe('pontoAlcancavel', () => {
  it('leva a parede e o móvel para a beira deles', () => {
    const piso = analisarPiso(G, [kit(7, 4)]);
    expect(pontoAlcancavel(piso, { x: 256, y: 300 }, { x: 300, y: -20 })).toEqual({ x: 300, y: 4 });
    expect(pontoAlcancavel(piso, { x: 256, y: 300 }, { x: 600, y: 400 })).toEqual({ x: 503, y: 316 });
    expect(pontoAlcancavel(piso, { x: 256, y: 300 }, { x: 240, y: 135 })).toEqual({ x: 240, y: 124 });
  });

  it('fica do lado do muro em que o personagem está', () => {
    const piso = analisarPiso(G, muro());
    const [esquerda, direita] = [{ x: 100, y: 160 }, { x: 400, y: 160 }];
    for (const [de, alvo] of [[esquerda, direita], [direita, esquerda]] as const) {
      const p = pontoAlcancavel(piso, de, alvo)!;
      expect(encontrarRota(piso, de, p)).not.toBeNull();
      expect(encontrarRota(piso, alvo, p)).toBeNull();
    }
  });
});

describe('Caminhada', () => {
  const andar = (de: Vetor, rota: Vetor[], piso: ReturnType<typeof analisarPiso>, dt: number) => {
    const caminhada = new Caminhada(de, rota);
    let posicao = de;
    let quadros = 0;
    for (;;) {
      const passo = caminhada.avancar(posicao, dt, piso.obstaculos);
      quadros++;
      expect(encontrarColisao(passo.posicao, piso.obstaculos)).toBeUndefined();
      expect(Math.hypot(passo.posicao.x - posicao.x, passo.posicao.y - posicao.y)).toBeLessThan(VELOCIDADE * dt + 0.01);
      posicao = passo.posicao;
      if (passo.situacao !== 'andando') return { posicao, tempo: quadros * dt, situacao: passo.situacao };
    }
  };

  it.each([1 / 144, 1 / 60, 0.1])('para exatamente no destino, sem atravessar nem travar, com quadros de %f s', (dt) => {
    for (const { piso, de, ate } of arranjos(120)) {
      const rota = encontrarRota(piso, de, ate);
      if (!rota) continue;
      const { posicao, tempo, situacao } = andar(de, rota, piso, dt);
      expect(situacao).toBe('chegou');
      expect(posicao).toEqual(ate);
      // A velocidade é a do modo manual, com uma folga pequena por quina e pelo último quadro.
      const ideal = comprimento(de, rota) / VELOCIDADE;
      expect(tempo).toBeGreaterThan(ideal - 0.001);
      expect(tempo).toBeLessThan(ideal + 2 * dt + rota.length * 0.1);
    }
  });

  it('vira a cada trecho, menos nos curtos', () => {
    const rota = [{ x: 200, y: 100 }, { x: 200, y: 200 }, { x: 205, y: 200 }, { x: 205, y: 280 }, { x: 100, y: 280 }];
    const caminhada = new Caminhada({ x: 100, y: 100 }, rota);
    const sentidos: string[] = [];
    let posicao: Vetor = { x: 100, y: 100 };
    for (;;) {
      const passo = caminhada.avancar(posicao, 1 / 60, []);
      const sentido = `${passo.sentido.x},${passo.sentido.y}`;
      if (sentidos.at(-1) !== sentido) sentidos.push(sentido);
      posicao = passo.posicao;
      if (passo.situacao === 'chegou') break;
    }
    expect(sentidos).toEqual(['1,0', '0,1', '-1,0']); // o trecho de 5 px não o vira para o leste
  });

  it('desiste depois de meio segundo sem avançar', () => {
    const piso = analisarPiso(G, muro());
    const { posicao, tempo, situacao } = andar({ x: 200, y: 48 }, [{ x: 400, y: 48 }], piso, 0.05);
    expect(situacao).toBe('preso');
    expect(posicao.x).toBe(224 - 9);
    expect(tempo).toBeLessThan(0.8);
  });
});

describe('ModoAndar', () => {
  const iniciar = (objetos = [kit(7, 4)], posicao: Vetor = { x: 100, y: 160 }) => {
    const partida = criarPartida();
    partida.garagem = { ...G };
    partida.objetos = objetos;
    Object.assign(partida.personagem, posicao);
    const modo = new ModoAndar(partida);
    const quadro = () => {
      const passo = modo.avancar(partida.personagem, 0.05, analisarPiso(G, partida.objetos).obstaculos);
      if (passo) Object.assign(partida.personagem, passo.posicao);
      return passo;
    };
    const ateParar = () => {
      for (let i = 0; i < 500; i++) {
        const passo = quadro();
        if (passo?.situacao !== 'andando') return passo?.situacao;
      }
      throw new Error('nunca parou');
    };
    return { partida, modo, quadro, ateParar };
  };

  it('o móvel leva à frente dele; andar leva até lá e volta ao estado livre', () => {
    for (const rotacao of ROTACOES) {
      const o = kit(7, 4, rotacao);
      const { partida, modo, quadro, ateParar } = iniciar([o]);
      modo.escolherObjeto(o.id);
      expect(modo.estado).toEqual({ tipo: 'destino', haCaminho: true, objeto: o, ponto: pontoDeUso(o) });
      expect(quadro()).toBeNull(); // só anda depois de confirmar
      modo.andar();
      expect(modo.estado.tipo).toBe('andando');
      expect(ateParar()).toBe('chegou');
      expect(modo.estado.tipo).toBe('livre');
      expect(partida.personagem).toMatchObject(pontoDeUso(o));
    }
    expect(ROTACOES.map((r) => direcaoDeUso(kit(0, 0, r)))).toEqual(['leste', 'norte', 'leste', 'norte']);
  });

  it('o toque vai até uma célula de distância; mais longe avisa ou não é destino', () => {
    const { modo } = iniciar(muro());
    modo.escolherPonto({ x: 50, y: -32 + 4 });
    expect(modo.estado).toMatchObject({ tipo: 'destino', haCaminho: true, ponto: { x: 50, y: 4 } });
    modo.escolherPonto({ x: 50, y: -40 }); // fora da garagem fecha
    expect(modo.estado.tipo).toBe('livre');
    modo.escolherPonto({ x: 400, y: 160 });
    expect(modo.estado).toEqual({ tipo: 'destino', haCaminho: false, objeto: null, ponto: { x: 400, y: 160 } });
    modo.andar();
    expect(modo.estado.tipo).toBe('destino');
  });

  it('andando, outro destino para e pergunta; fora da garagem e o mesmo móvel não mudam nada', () => {
    const o = kit(7, 4);
    const { modo, quadro } = iniciar([o]);
    modo.escolherObjeto(o.id);
    modo.andar();
    quadro();
    const andando = modo.estado;
    modo.escolherPonto({ x: -200, y: 100 });
    modo.escolherObjeto(o.id);
    expect(modo.estado).toBe(andando);
    modo.escolherPonto({ x: 30, y: 30 });
    expect(modo.estado).toMatchObject({ tipo: 'destino', ponto: { x: 30, y: 30 } });
    expect(quadro()).toBeNull();
    modo.andar();
    quadro();
    modo.encerrar();
    expect(quadro()).toBeNull();
  });

  it('vai ao computador pedido; sem pedido, ou sem caminho até ele, vai ao mais perto', () => {
    const [longe, perto] = [{ ...kit(12, 4), id: 1 }, { ...kit(1, 4), id: 2 }];
    const { modo, partida, ateParar } = iniciar([longe, perto], { x: 60, y: 60 });
    expect(modo.irAoComputador(1)).toBe(true);
    expect(modo.alvo).toEqual(longe);
    modo.encerrar();
    expect(modo.irAoComputador(null)).toBe(true);
    expect(modo.alvo).toEqual(perto);
    expect(ateParar()).toBe('chegou');
    expect(partida.personagem).toMatchObject(pontoDeUso(perto));

    // O pedido está do outro lado de um muro, e o outro, deste.
    const fechado = iniciar([...muro(), { ...kit(12, 4), id: 91 }, { ...kit(1, 4), id: 92 }], { x: 60, y: 60 }).modo;
    expect(fechado.irAoComputador(91)).toBe(true);
    expect(fechado.alvo!.id).toBe(92);
    expect(iniciar([]).modo.irAoComputador(null)).toBe(false);
  });

  it('o carro tem opções, mas não é destino; vendido, não é mais alvo', () => {
    const { modo, partida } = iniciar();
    partida.garagem = { ...partida.garagem, carro: { coluna: 6, linha: 0 } };
    modo.escolherPonto({ x: 30, y: 30 });
    modo.andar();
    modo.escolherCarro();
    expect([modo.estado, modo.alvo]).toEqual([{ tipo: 'carro' }, null]);
    modo.andar();
    expect(modo.estado.tipo).toBe('carro');
    modo.escolherPonto({ x: -300, y: 0 });
    expect(modo.estado.tipo).toBe('livre');
    partida.garagem.carro = null;
    modo.escolherCarro();
    expect(modo.estado.tipo).toBe('livre');
  });

  it('já no destino, chega na hora', () => {
    const { modo, quadro } = iniciar();
    modo.escolherPonto({ x: 100, y: 160 });
    modo.andar();
    expect(quadro()).toMatchObject({ situacao: 'chegou', posicao: { x: 100, y: 160 } });
  });

  it('refaz a rota uma só vez, mesmo que a nova também não ande', () => {
    const { partida, modo } = iniciar([], { x: 100, y: 48 });
    modo.escolherPonto({ x: 400, y: 48 });
    modo.andar();
    // Um obstáculo que a partida não conhece: toda rota nova passa por ele.
    const surpresa = [{ x: 150, y: 0, largura: 20, altura: 320 }];
    let quadros = 0;
    while (modo.estado.tipo === 'andando' && quadros < 200) {
      const passo = modo.avancar(partida.personagem, 0.05, surpresa);
      Object.assign(partida.personagem, passo!.posicao);
      quadros++;
    }
    expect(modo.estado).toMatchObject({ tipo: 'destino', haCaminho: false });
    expect(quadros * 0.05).toBeGreaterThan(1); // tentou de novo
    expect(quadros * 0.05).toBeLessThan(2);
  });

  it('se o caminho mudar, refaz a rota; se não houver mais, para e avisa', () => {
    const { partida, modo, ateParar } = iniciar([], { x: 100, y: 48 });
    modo.escolherPonto({ x: 400, y: 48 });
    modo.andar();
    partida.objetos = [kit(7, 0, 'leste')];
    expect(ateParar()).toBe('chegou');
    expect(partida.personagem).toMatchObject({ x: 400, y: 48 });

    modo.escolherPonto({ x: 100, y: 48 });
    modo.andar();
    partida.objetos = muro();
    expect(ateParar()).toBe('preso');
    expect(modo.estado).toEqual({ tipo: 'destino', haCaminho: false, objeto: null, ponto: { x: 100, y: 48 } });
  });
});
