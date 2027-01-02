"""Simula os trabalhos rápidos e a dívida. Os valores são os de docs/BALANCEAMENTO.md.

Uso: python3 ferramentas/simular_trabalhos.py [partidas por perfil]
Dinheiro em centavos e tempo em minutos de jogo. Representa o modelo, não jogadores reais.
"""
import random
import sys
from collections import namedtuple

SEMANA = 5
DIVIDA, KIT = 1000_00, 300_00
NOTA_INICIAL = 53
NIVEL_PEDIDO = {'fácil': 1, 'médio': 3, 'difícil': 5, 'grande': 6}
# Minutos trabalhados em uma habilidade para chegar aos níveis 2, 3, 4, 5 e 6.
MINUTOS_NIVEL = (10, 22.5, 37.5, 55, 75)
CHANCES = ((90, 10, 0, 0), (75, 25, 0, 0), (60, 35, 5, 0), (50, 40, 10, 0), (40, 38, 17, 5), (35, 33, 22, 10))
ENTRE_OFERTAS, VIDA_OFERTA = (1.5, 5.5), (5, 15)
MAXIMO_OFERTAS, FACEIS_GARANTIDOS, SEMANAS_GARANTIDAS = 6, 2, 8

Trabalho = namedtuple('Trabalho', 'nome faixa habilidade valor minutos prazo pontos')
TRABALHOS = [Trabalho(nome, f, h, v * 100, m, p * SEMANA, n) for nome, f, h, v, m, p, n in (
    ('Corrigir a pontuação', 'fácil', 'Programação', 15, 1.5, 1, 1),
    ('Desenhar ícones', 'fácil', 'Arte', 20, 2, 1, 1),
    ('Ajustar o pulo', 'fácil', 'Design', 30, 3, 2, 2),
    ('Visual do menu', 'fácil', 'Arte', 45, 5, 2, 3),
    ('Mecânica simples de luta', 'fácil', 'Design', 60, 6, 3, 3),
    ('Script básico de corrida', 'fácil', 'Programação', 100, 10.5, 4, 5),
    ('Itens do inventário', 'médio', 'Arte', 80, 6, 2, 4),
    ('IA do goblin', 'médio', 'Programação', 120, 8.5, 3, 5),
    ('Fase completa', 'médio', 'Design', 160, 11.5, 4, 6),
    ('Animações do chefe', 'difícil', 'Arte', 200, 9.5, 3, 6),
    ('Modo para dois jogadores', 'difícil', 'Programação', 280, 13, 4, 7),
    ('Sistema de missões', 'difícil', 'Design', 400, 18, 6, 8),
    ('Base de um jogo', 'grande', 'Programação', 600, 18, 6, 8),
    ('Arte completa de um jogo', 'grande', 'Arte', 800, 24, 8, 9),
    ('Jogo encomendado', 'grande', 'Design', 1000, 28, 9, 10))]
Oferta = namedtuple('Oferta', 'trabalho some')
# uso: parte do tempo trabalhada; pausa: minutos entre trabalhos; desiste: chance por trabalho.
Perfil = namedtuple('Perfil', 'nome uso inicio pausa escolher desiste kits', defaults=(0, 1))


def nivel(minutos):
    return 1 + sum(minutos >= m for m in MINUTOS_NIVEL)


def efeito(trabalho, n):
    """Duração em minutos e porcentagem paga para quem tem o nível `n`."""
    falta = max(0, NIVEL_PEDIDO[trabalho.faixa] - n)
    return trabalho.minutos * (4 + falta) / 4, 100 - 10 * falta


def pagamento_vencido(valor, qualidade, feito, total):
    """Parte pronta menos um quarto do que faltou, em centavos, para baixo. Tempos em ms."""
    return valor * qualidade * max(0, 5 * feito - total) // (4 * total * 100)


def perda_vencido(parte):
    return 3 if parte >= .75 else 4 if parte >= .5 else 6


def desistencia(valor, fase):
    """Multa em centavos e pontos perdidos."""
    porcento, pontos = (10, 3) if fase < .25 else (20, 6) if fase < .75 else (30, 8)
    return max(5_00, valor * porcento // 100), pontos


def simular(perfil, semente, semanas=15, desistencias=0, paga_logo=False):
    """`desistencias`: quantas das 5 primeiras escolhas são abandonadas. `paga_logo`: não guarda dinheiro."""
    r = random.Random(semente)
    caixa, divida, pendente, nota = DIVIDA - KIT * perfil.kits, DIVIDA, 0, NOTA_INICIAL
    habilidades, ofertas = {'Programação': 0.0, 'Arte': 0.0, 'Design': 0.0}, []
    t, proxima, trabalhado, escolhas = perfil.inicio, 0.0, 0.0, 0
    abandonar = set(r.sample(range(5), desistencias))
    quitou = tempo_real = None
    marcos, parado = {}, 0.0
    multado = falida = False
    if paga_logo:
        divida, caixa = divida - caixa, 0

    def vencimentos(ate):
        nonlocal caixa, divida, multado, falida, quitou
        for semana in (12, 15):
            if quitou or falida or ate < semana * SEMANA or (semana == 12 and multado):
                continue
            if caixa >= divida:
                caixa, divida, quitou = caixa - divida, 0, semana
            elif semana == 12:
                divida, caixa, multado = divida - caixa, 0, True
                divida += -(-divida * 5 // 100)
            else:
                falida = True

    def ofertar(faixa, quando):
        trabalho = r.choice([x for x in TRABALHOS if x.faixa == faixa])
        ofertas.append(Oferta(trabalho, quando + r.uniform(*VIDA_OFERTA)))
        if trabalho.valor == 1000_00:
            marcos.setdefault('mil', quando / SEMANA + 1)

    while t < semanas * SEMANA and not falida:
        while proxima <= t:
            ofertas = [o for o in ofertas if o.some > proxima]
            if len(ofertas) < MAXIMO_OFERTAS:
                ofertar(r.choices(list(NIVEL_PEDIDO), CHANCES[nota // 20])[0], proxima)
            proxima += r.uniform(*ENTRE_OFERTAS)
        ofertas = [o for o in ofertas if o.some > t]
        while t < SEMANAS_GARANTIDAS * SEMANA and sum(o.trabalho.faixa == 'fácil' for o in ofertas) < FACEIS_GARANTIDOS:
            ofertar('fácil', t)
        oferta = perfil.escolher(ofertas, habilidades, r, perfil) if perfil.uso else None
        if not oferta:
            antes, t = t, max(proxima, t + .1)
            parado += t - max(antes, SEMANAS_GARANTIDAS * SEMANA) if t > SEMANAS_GARANTIDAS * SEMANA else 0
            vencimentos(t)
            continue
        ofertas.remove(oferta)
        trabalho, h = oferta.trabalho, oferta.trabalho.habilidade
        total, qualidade = efeito(trabalho, nivel(habilidades[h]))
        uso = min(1, max(.05, r.gauss(perfil.uso, .05)))
        gasto = min(total / uso, trabalho.prazo)
        desiste = escolhas in abandonar or r.random() < perfil.desiste
        escolhas += 1
        if desiste:
            gasto *= r.random()
        feito = gasto * uso
        fim = t + gasto
        vencimentos(fim)
        if falida:
            break
        habilidades[h] += feito
        trabalhado += feito
        if desiste:
            multa, pontos = desistencia(trabalho.valor, max(feito / total, gasto / trabalho.prazo))
            pago = min(caixa, multa)
            caixa, pendente, nota = caixa - pago, pendente + multa - pago, max(0, nota - pontos)
        else:
            if total / uso <= trabalho.prazo:
                ganho, nota = trabalho.valor * qualidade // 100, min(100, nota + trabalho.pontos)
            else:
                ganho = pagamento_vencido(trabalho.valor, qualidade, int(feito * 60000), int(total * 60000))
                nota = max(0, nota - perda_vencido(feito / total))
            retido = min(pendente, ganho // 2)
            caixa, pendente = caixa + ganho - retido, pendente - retido
        if not quitou and caixa >= divida:
            caixa, divida, quitou = caixa - divida, 0, int(fim // SEMANA) + 1
            tempo_real = {v: fim - trabalhado + trabalhado / v for v in (1, 2, 3)}
        elif not quitou and paga_logo:
            divida, caixa = divida - caixa, 0
        if nota >= 80:
            marcos.setdefault('quatro estrelas', fim / SEMANA + 1)
        t = fim + perfil.pausa
    if not quitou and not falida:
        vencimentos(t)
    return dict(quitou=quitou, falida=falida, nota=nota, tempo_real=tempo_real, marcos=marcos,
                sem_trabalho=parado / SEMANA)


def rende(oferta, habilidades, perfil):
    """Centavos por minuto, ou zero se não couber no prazo."""
    total, qualidade = efeito(oferta.trabalho, nivel(habilidades[oferta.trabalho.habilidade]))
    dura = total / perfil.uso
    return oferta.trabalho.valor * qualidade / 100 / (dura + perfil.pausa) if dura <= oferta.trabalho.prazo * .97 else 0


def melhor(ofertas, habilidades, r, perfil):
    return max((o for o in ofertas if rende(o, habilidades, perfil)), key=lambda o: rende(o, habilidades, perfil), default=None)


def no_nivel(ofertas, habilidades, r, perfil):
    cabem = [o for o in ofertas if rende(o, habilidades, perfil)
             and nivel(habilidades[o.trabalho.habilidade]) >= NIVEL_PEDIDO[o.trabalho.faixa]]
    return r.choice(cabem) if cabem else None


def so_faceis(ofertas, habilidades, r, perfil):
    faceis = [o for o in ofertas if o.trabalho.faixa == 'fácil']
    return r.choice(faceis) if faceis else None


def mais_caro(ofertas, habilidades, r, perfil):
    return max(ofertas, key=lambda o: o.trabalho.valor, default=None)


def qualquer(ofertas, habilidades, r, perfil):
    return r.choice(ofertas) if ofertas else None


PERFIS = (
    Perfil('Perfeito', .95, .5, .15, melhor), Perfil('Calmo', .78, 1.5, .5, no_nivel),
    Perfil('Só fáceis', .85, 1, .25, so_faceis), Perfil('Mais caro, sem terminar', .50, 1.5, .5, mais_caro),
    Perfil('Mais caro, com calma', .78, 1.5, .5, mais_caro), Perfil('Desiste de 40%', .75, 1.5, .5, qualquer, .4),
    Perfil('Distraído', .40, 5, 1.5, no_nivel), Perfil('Calmo com 3 kits', .78, 1.5, .5, no_nivel, 0, 3),
    Perfil('Parado', 0, 0, 0, qualquer))


def resumo(nome, partidas):
    def faixa(valores, casas=0):
        v = sorted(valores)
        return ' / '.join(f'{v[int(f * (len(v) - 1))]:.{casas}f}' for f in (.1, .5, .9)) if v else '-'
    semanas = [p['quitou'] for p in partidas if p['quitou']]
    reais = [p['tempo_real'] for p in partidas if p['tempo_real']]
    parte = lambda n: f'{100 * n / len(partidas):.1f}%'
    print(f"{nome:44} quita {faixa(semanas):12} | 8 a 10: {parte(sum(8 <= s <= 10 for s in semanas)):6}"
          f" | até 12: {parte(sum(s <= 12 for s in semanas)):6} | falência {parte(sum(p['falida'] for p in partidas)):6}"
          f" | nota {faixa(p['nota'] for p in partidas):12} | minutos reais a 1x {faixa((x[1] for x in reais), 1)}, a 3x {faixa((x[3] for x in reais), 1)}")


if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 5000
    print('Faixas: 10% / metade / 90% das partidas.')
    for perfil in PERFIS:
        resumo(perfil.nome, [simular(perfil, i) for i in range(n)])
    for perfil in PERFIS[:2]:
        for vezes in (1, 2):
            for paga in (False, True):
                nome = f"{perfil.nome}, desiste {vezes}x" + (', sem guardar dinheiro' if paga else '')
                resumo(nome, [simular(perfil, i, desistencias=vezes, paga_logo=paga) for i in range(n)])
    for uso in (.5, .55, .6, .7, .8, .9):
        resumo(f'Calmo usando {uso:.0%} do tempo', [simular(PERFIS[1]._replace(uso=uso), i) for i in range(n)])
    print('\n40 semanas: semana em que acontece (10% / metade / 90% de quem chega lá) e tempo sem trabalho depois da 8.')
    for perfil in PERFIS[:3]:
        partidas = [simular(perfil, i, semanas=40) for i in range(n // 5)]
        for marco in ('quatro estrelas', 'mil'):
            v = sorted(p['marcos'][marco] for p in partidas if marco in p['marcos'])
            print(f"{perfil.nome:12} {marco:16} {100 * len(v) / len(partidas):.0f}% das partidas:",
                  ' / '.join(f'{v[int(x * (len(v) - 1))]:.0f}' for x in (.1, .5, .9)))
        print(f"{perfil.nome:12} sem trabalho     {100 * sum(p['sem_trabalho'] for p in partidas) / len(partidas) / 32:.0f}%")
