"""Gera toda a pixel art do jogo em src/assets. Uso: npm run arte (precisa de Pillow)."""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

SAIDA = Path(__file__).resolve().parent.parent / "src" / "assets"

# --- Paleta -----------------------------------------------------------------
CONTORNO = "#241b2e"
PELE, PELE_S = "#e8b088", "#c98a66"
CABELO, CABELO_S, CABELO_L = "#5a3630", "#43262a", "#77493a"
CASACO, CASACO_S, CASACO_L = "#de6b35", "#b54d2a", "#f08c4e"
CALCA, CALCA_S = "#44618c", "#334a70"
TENIS, TENIS_S = "#f1ead9", "#c3b8ac"
PISO, PISO_L, PISO_S, JUNTA = "#8f8c93", "#9a979d", "#85828a", "#6f6b76"
PAREDE, PAREDE_L, PAREDE_S = "#e6d8b8", "#efe4c9", "#d1c09d"
BARRA, BARRA_L, BARRA_S = "#4b8783", "#5b9a94", "#3b6c6c"
TOPO, TOPO_L, TOPO_S = "#4a3d57", "#5f5070", "#372c43"
MADEIRA, MADEIRA_L, MADEIRA_S, MADEIRA_E = "#c08a58", "#e8b088", "#96643f", "#7b4f3a"
MADEIRA_V = "#b0694b"
PLASTICO, PLASTICO_L, PLASTICO_S, PLASTICO_E = "#e6d8b8", "#f1ead9", "#d1c09d", "#c3b8ac"
METAL, METAL_L, METAL_S, METAL_E = "#a9b3bd", "#c5ced4", "#87919f", "#6b7386"
VIDRO, VIDRO_L, VIDRO_S = "#7fc4d8", "#a9dbd7", "#5fa8c8"


def cor(hexa, alfa=255):
    return tuple(int(hexa[i:i + 2], 16) for i in (1, 3, 5)) + (alfa,)


class Tela:
    """Canvas de pixels sem anti-aliasing."""

    def __init__(self, largura, altura, fundo=None):
        self.img = Image.new("RGBA", (largura, altura), cor(fundo) if fundo else (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    def ret(self, x, y, l, a, c):
        if l > 0 and a > 0:
            self.d.rectangle((x, y, x + l - 1, y + a - 1), fill=cor(c))

    def px(self, x, y, c):
        if 0 <= x < self.img.width and 0 <= y < self.img.height:
            self.img.putpixel((x, y), cor(c))

    def contornar(self, c):
        origem = self.img.copy()
        for y in range(self.img.height):
            for x in range(self.img.width):
                if origem.getpixel((x, y))[3]:
                    continue
                if any(0 <= x + i < origem.width and 0 <= y + j < origem.height
                       and origem.getpixel((x + i, y + j))[3]
                       for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.px(x, y, c)


# --- Personagem ---------------------------------------------------------------
# Folha: uma linha por direção (sul, sudeste, leste, nordeste, norte); as outras
# três são espelhadas no jogo. Colunas 0-3: parado. Colunas 4-11: caminhada.
QUADRO_L, QUADRO_A = 32, 48
DIRECOES = {
    # quadris (longe, perto), passo do pé (x, y), largura do tronco, ombros (longe, perto)
    "sul": dict(quadril=(13, 19), passo=(0, 2), tronco=14, ombro=(8, 24)),
    "sudeste": dict(quadril=(18, 14), passo=(4, 1), tronco=13, ombro=(22, 10)),
    "leste": dict(quadril=(17, 15), passo=(5, 0), tronco=10, ombro=(17, 15)),
    "nordeste": dict(quadril=(14, 18), passo=(4, -1), tronco=13, ombro=(10, 22)),
    "norte": dict(quadril=(19, 13), passo=(0, -2), tronco=14, ombro=(24, 8)),
}


def membro(t, x0, y0, x1, y1, largura, c, c_borda):
    passos = max(1, y1 - y0)
    for i in range(passos + 1):
        x = round(x0 + (x1 - x0) * i / passos) - largura // 2
        t.ret(x, y0 + i, largura, 1, c)
        t.ret(x + largura - 1, y0 + i, 1, 1, c_borda)


def desenhar_cabeca(t, direcao, y, piscando):
    # Volume do cabelo com cantos arredondados.
    t.ret(10, y, 12, 1, CABELO_L)
    t.ret(9, y + 1, 14, 1, CABELO_L)
    t.ret(8, y + 2, 16, 11, CABELO)
    t.ret(9, y + 13, 14, 2, CABELO_S)
    t.ret(11, y - 1, 5, 1, CABELO)
    t.ret(13, y + 2, 6, 1, CABELO_L)
    olho = lambda x: t.ret(x, y + 8 + (2 if piscando else 0), 2, 1 if piscando else 3, CONTORNO)

    if direcao == "sul":
        t.ret(10, y + 5, 12, 9, PELE)
        t.ret(11, y + 14, 10, 1, PELE_S)
        t.ret(8, y + 8, 2, 3, PELE_S)
        t.ret(22, y + 8, 2, 3, PELE_S)
        t.ret(10, y + 5, 5, 2, CABELO)
        t.ret(15, y + 5, 7, 1, CABELO)
        t.px(10, y + 7, CABELO)
        t.px(21, y + 6, CABELO)
        olho(12), olho(18)
        t.ret(15, y + 12, 2, 1, PELE_S)
    elif direcao == "sudeste":
        t.ret(13, y + 5, 10, 9, PELE)
        t.ret(13, y + 14, 9, 1, PELE_S)
        t.ret(10, y + 8, 2, 3, PELE)
        t.px(11, y + 9, PELE_S)
        t.ret(12, y + 5, 7, 2, CABELO)
        t.ret(19, y + 5, 4, 1, CABELO)
        olho(15), olho(20)
        t.ret(18, y + 12, 3, 1, PELE_S)
    elif direcao == "leste":
        t.ret(16, y + 5, 8, 9, PELE)
        t.ret(16, y + 14, 6, 1, PELE_S)
        t.ret(24, y + 10, 1, 2, PELE)
        t.ret(12, y + 8, 3, 3, PELE)
        t.px(13, y + 9, PELE_S)
        t.ret(15, y + 5, 7, 2, CABELO)
        olho(20)
        t.ret(21, y + 12, 2, 1, PELE_S)
    elif direcao == "nordeste":
        t.ret(21, y + 7, 3, 6, PELE)
        t.ret(17, y + 8, 2, 3, PELE)
        t.px(18, y + 9, PELE_S)
        t.ret(10, y + 6, 1, 6, CABELO_S)
        t.ret(13, y + 8, 1, 5, CABELO_S)
    else:
        t.ret(7, y + 8, 1, 3, PELE_S)
        t.ret(24, y + 8, 1, 3, PELE_S)
        t.ret(12, y + 7, 1, 6, CABELO_S)
        t.ret(19, y + 6, 1, 7, CABELO_S)
        t.ret(15, y + 9, 1, 4, CABELO_S)


def desenhar_tronco(t, direcao, corpo):
    l = DIRECOES[direcao]["tronco"]
    x = 16 - l // 2
    y = 22 + corpo
    t.ret(x, y, l, 13, CASACO)
    t.ret(x + l - 3, y, 3, 13, CASACO_S)
    t.ret(x + 1, y + 1, 2, 9, CASACO_L)
    t.ret(x, y + 11, l, 2, CASACO_S)
    if direcao in ("sul", "sudeste"):
        meio = 16 if direcao == "sul" else 18
        t.ret(meio - 3, y + 7, 6, 3, CASACO_S)       # bolso
        t.ret(meio - 2, y + 1, 1, 3, TENIS)          # cordões
        t.ret(meio + 1, y + 1, 1, 3, TENIS)
    if direcao in ("norte", "nordeste"):
        t.ret(11, y, 10, 4, CASACO_S)                # capuz
        t.ret(12, y, 8, 3, CASACO_L)


def desenhar_personagem(direcao, fase=None, respirando=False, piscando=False):
    """fase: posição no ciclo de caminhada (0 a 1) ou None quando parado."""
    p = DIRECOES[direcao]
    t = Tela(QUADRO_L, QUADRO_A)
    andando = fase is not None
    ang = 0 if fase is None else fase * math.tau
    # O corpo sobe quando as pernas se cruzam e desce no contato.
    corpo = (-1 if abs(math.cos(ang)) < 0.5 else 0) if andando else (1 if respirando else 0)

    def perna(lado, a):
        balanco = math.cos(a) if andando else 0
        ergue = max(0, math.sin(a)) * 3 if andando else 0
        hx = p["quadril"][lado]
        fx = round(hx + p["passo"][0] * balanco)
        fy = round(42 + p["passo"][1] * balanco - ergue)
        membro(t, hx, 33 + corpo, fx, fy, 6 if direcao in ("leste",) else 5,
               CALCA if lado else CALCA_S, CALCA_S)
        ponta = 2 if p["passo"][0] else 0
        t.ret(fx - 2, fy, 5 + ponta, 2, TENIS if lado else TENIS_S)
        t.ret(fx - 2, fy + 2, 5 + ponta, 1, TENIS_S)

    def braco(lado, a):
        balanco = math.cos(a) if andando else 0
        ox, oy = p["ombro"][lado], 24 + corpo
        mx = round(ox + p["passo"][0] * 0.9 * balanco)
        my = round(32 + corpo + p["passo"][1] * 0.8 * balanco)
        membro(t, ox, oy, mx, my, 4, CASACO if lado else CASACO_S, CASACO_S)
        t.ret(mx - 2, my, 4, 2, PELE if lado else PELE_S)

    perna(0, ang + math.pi)
    perna(1, ang)
    if direcao != "sul":
        braco(0, ang)

    desenhar_tronco(t, direcao, corpo)
    if direcao == "sul":
        braco(0, ang)
    braco(1, ang + math.pi)
    desenhar_cabeca(t, direcao, 7 + corpo, piscando)
    t.contornar(CONTORNO)
    return t.img


def gerar_personagem():
    colunas = 12
    folha = Image.new("RGBA", (QUADRO_L * colunas, QUADRO_A * len(DIRECOES)))
    for linha, direcao in enumerate(DIRECOES):
        quadros = [
            desenhar_personagem(direcao),
            desenhar_personagem(direcao, respirando=True),
            desenhar_personagem(direcao, piscando=True),
            desenhar_personagem(direcao, respirando=True, piscando=True),
        ] + [desenhar_personagem(direcao, fase=i / 8) for i in range(8)]
        for coluna, q in enumerate(quadros):
            folha.paste(q, (coluna * QUADRO_L, linha * QUADRO_A))
    folha.save(SAIDA / "personagem.png")

    sombra = Image.new("RGBA", (24, 8))
    ImageDraw.Draw(sombra).ellipse((0, 0, 23, 7), fill=cor(CONTORNO, 90))
    sombra.save(SAIDA / "sombra.png")


# --- Garagem: peças repetíveis, montadas no jogo conforme o tamanho da sala ----
def salpicar(t, quantidade, cores, rnd):
    for _ in range(quantidade):
        x, y = rnd.randrange(t.img.width), rnd.randrange(t.img.height)
        t.ret(x, y, rnd.choice((1, 1, 2)), 1, rnd.choice(cores))


def gerar_piso():
    """Três placas de concreto de 64x64 lado a lado."""
    folha = Image.new("RGBA", (192, 64))
    for i in range(3):
        rnd = random.Random(40 + i)
        t = Tela(64, 64, PISO)
        salpicar(t, 34, (PISO_L, PISO_S), rnd)
        t.ret(0, 0, 64, 1, PISO_L)
        t.ret(0, 0, 1, 64, PISO_L)
        t.ret(0, 63, 64, 1, JUNTA)
        t.ret(63, 0, 1, 64, JUNTA)
        if i == 1:  # rachadura
            x, y = 14, 6
            while y < 40:
                t.px(x, y, JUNTA)
                t.px(x + 1, y, PISO_L)
                x += rnd.choice((-1, 0, 1, 1))
                y += 1
        if i == 2:  # lasca no canto
            t.ret(52, 57, 9, 3, PISO_S)
            t.ret(54, 56, 6, 1, JUNTA)
        folha.paste(t.img, (i * 64, 0))
    folha.save(SAIDA / "piso.png")


def gerar_paredes():
    t = Tela(32, 80, PAREDE)                         # face da parede do fundo
    for linha, y in enumerate(range(0, 48, 12)):
        t.ret(0, y + 11, 32, 1, PAREDE_S)
        t.ret(0, y, 32, 1, PAREDE_L)
        t.ret(8 if linha % 2 else 24, y, 1, 11, PAREDE_S)
    t.ret(0, 0, 32, 4, PAREDE_S)                     # sombra do teto
    t.ret(0, 46, 32, 2, TOPO)
    t.ret(0, 48, 32, 27, BARRA)
    t.ret(0, 48, 32, 1, BARRA_L)
    t.ret(15, 49, 1, 26, BARRA_S)
    t.ret(16, 49, 1, 26, BARRA_L)
    t.ret(31, 49, 1, 26, BARRA_S)
    t.ret(0, 49, 1, 26, BARRA_L)
    t.ret(0, 74, 32, 6, TOPO)
    t.ret(0, 74, 32, 1, TOPO_L)
    t.img.save(SAIDA / "parede.png")

    t = Tela(16, 16, TOPO)                           # topo das paredes, visto de cima
    t.ret(0, 0, 16, 16, TOPO)
    for x, y in ((3, 4), (11, 2), (7, 9), (13, 12), (2, 13)):
        t.ret(x, y, 2, 1, TOPO_L)
        t.ret(x + 1, y + 1, 2, 1, TOPO_S)
    t.img.save(SAIDA / "topo.png")

    rnd = random.Random(7)                           # calçamento do lado de fora
    t = Tela(64, 64, "#2b2a3d")
    for y in range(0, 64, 16):
        for x in range(-16, 64, 32):
            x0 = x + (16 if (y // 16) % 2 else 0)
            t.ret(x0, y, 31, 15, rnd.choice(("#312f45", "#302e43", "#33314a")))
            t.ret(x0, y, 31, 1, "#393750")
    t.img.save(SAIDA / "exterior.png")


def gerar_decoracao():
    # Portão de enrolar.
    t = Tela(160, 72, TOPO_S)
    t.ret(0, 0, 160, 10, TOPO)
    t.ret(0, 0, 160, 1, TOPO_L)
    t.ret(0, 9, 160, 1, CONTORNO)
    for y in range(10, 70, 8):
        t.ret(6, y, 148, 8, "#a9b3bd")
        t.ret(6, y, 148, 2, "#c5ced4")
        t.ret(6, y + 6, 148, 1, "#87919f")
        t.ret(6, y + 7, 148, 1, "#5f677a")
    t.ret(6, 10, 148, 3, "#5f677a")
    rnd = random.Random(12)
    for _ in range(16):                              # desgaste perto do chão
        t.ret(rnd.randrange(8, 148), rnd.randrange(48, 66), rnd.randrange(2, 5), 1, "#b0694b")
    t.ret(6, 64, 148, 6, "#6b7386")
    t.ret(6, 64, 148, 1, "#98a2ae")
    t.ret(70, 58, 20, 4, CONTORNO)
    t.ret(71, 58, 18, 2, "#e0b04c")
    t.ret(0, 70, 160, 2, CONTORNO)
    for x in (0, 154):
        t.ret(x, 10, 6, 60, TOPO)
        t.ret(x, 10, 1, 60, TOPO_L)
    t.img.save(SAIDA / "portao.png")

    # Janela.
    t = Tela(56, 34, "#7b4f3a")
    t.ret(0, 0, 56, 1, "#a06c4b")
    for x in (3, 29):
        t.ret(x, 3, 24, 26, "#7fc4d8")
        t.ret(x, 3, 24, 8, "#5fa8c8")
        t.ret(x, 22, 24, 7, "#a9dbd7")
        for i in range(12):
            t.ret(x + 15 - i // 2, 5 + i, 3, 1, "#c9ecec")
    t.ret(0, 31, 56, 3, "#a06c4b")
    t.ret(0, 33, 56, 1, "#573528")
    t.img.save(SAIDA / "janela.png")

    # Painel de ferramentas.
    t = Tela(64, 36, "#7b4f3a")
    t.ret(2, 2, 60, 32, "#c08a58")
    for y in range(5, 34, 5):
        for x in range(5, 62, 5):
            t.px(x, y, "#96643f")
    t.ret(9, 7, 10, 5, "#6b7386"), t.ret(9, 7, 10, 1, "#c5ced4"), t.ret(13, 12, 3, 16, "#de6b35")
    t.ret(26, 8, 3, 19, "#87919f"), t.ret(24, 6, 7, 5, "#87919f"), t.ret(26, 6, 3, 3, "#c08a58")
    t.ret(24, 24, 7, 5, "#87919f"), t.ret(26, 26, 3, 3, "#c08a58"), t.ret(26, 11, 1, 13, "#c5ced4")
    t.ret(38, 7, 5, 9, "#44618c"), t.ret(38, 7, 1, 9, "#6d8bb5"), t.ret(40, 16, 2, 12, "#c5ced4")
    t.ret(49, 8, 9, 8, "#e0b04c"), t.ret(52, 11, 3, 3, "#c08a58")
    for i in range(12):
        t.ret(49, 16 + i, 9 - i // 2, 1, "#c5ced4")
    t.img.save(SAIDA / "ferramentas.png")

    # Quadro de luz com eletroduto.
    t = Tela(22, 46)
    t.ret(9, 0, 4, 16, "#87919f"), t.ret(9, 0, 1, 16, "#c5ced4")
    t.ret(0, 14, 22, 30, "#6b7386"), t.ret(1, 15, 20, 28, "#a9b3bd"), t.ret(1, 15, 20, 1, "#c5ced4")
    t.ret(17, 27, 2, 5, CONTORNO)
    for i, l in enumerate((6, 5, 4, 5, 4, 3, 2, 1)):
        t.ret(6 + (0 if i < 3 else 1) + i // 3, 21 + i, l, 1, "#e0b04c")
    t.img.save(SAIDA / "quadro-luz.png")

    # Mancha de óleo no piso.
    t = Tela(56, 28)
    t.d.ellipse((4, 4, 44, 24), fill=cor("#5b5766", 150))
    t.d.ellipse((34, 10, 54, 22), fill=cor("#5b5766", 150))
    t.d.ellipse((12, 8, 34, 19), fill=cor("#474253", 190))
    t.d.ellipse((17, 10, 24, 12), fill=cor("#7f7a94", 170))
    t.img.save(SAIDA / "mancha.png")


# --- Kit de computador básico ---------------------------------------------------
# Folha: um quadro por frente (sul, oeste, norte, leste). A área ocupada fica
# centralizada em x = 64, com a borda de baixo em y = 140. O piso e as alturas usam
# a mesma escala: 1 px de profundidade ou de altura vale 1 px na tela.
# Mesa, tela, assento e encosto ficam em funções separadas para virarem camadas
# quando o personagem puder sentar.
KIT_L, KIT_A = 128, 144
FRENTES = ("sul", "oeste", "norte", "leste")
ALTURA_MESA, ALTURA_ASSENTO = 14, 10
# Mesa no piso: x, borda de baixo, largura e profundidade.
MESA = {"sul": (16, 114, 96, 38), "norte": (16, 140, 96, 38),
        "leste": (32, 140, 38, 96), "oeste": (58, 140, 38, 96)}
# Centro do assento no piso: onde fica a linha dos pés do personagem sentado.
ASSENTO = {"sul": (64, 123), "norte": (64, 92), "leste": (80, 92), "oeste": (48, 92)}
# Vidro do monitor no quadro sul: x, y, largura e altura. Nos outros não aparece.
TELA_MONITOR = 51, 61, 26, 15

CORES_PLASTICO = PLASTICO, PLASTICO_S, PLASTICO_L, PLASTICO_E
CORES_BASE = PLASTICO_S, PLASTICO_E, PLASTICO_L, PLASTICO_E
CORES_METAL = METAL, METAL_S, METAL_L, METAL_E
CORES_ESTOFADO = BARRA, BARRA_S, BARRA_L, BARRA_S


def caixa(t, x, y, l, p, a, cores=CORES_PLASTICO):
    """Bloco com contorno, visto de cima. y é a linha logo abaixo da face da frente."""
    topo, frente, luz, borda = cores
    t.ret(x - 1, y - a - p, l + 2, a + p, CONTORNO)
    t.ret(x, y - a - p - 1, l, a + p + 2, CONTORNO)
    t.ret(x, y - a - p, l, p, topo)
    t.ret(x, y - a - p, 1, p, luz)
    t.ret(x, y - a - p, l, 1, luz)
    t.ret(x, y - a, l, a, frente)
    t.ret(x, y - a, l, 1, luz)
    t.ret(x + l - 1, y - a + 1, 1, a - 1, borda)
    t.ret(x, y - 1, l, 1, borda)


def desenhar_sombras_do_kit(t, frente):
    """Mesma cor e transparência da sombra do personagem."""
    camada = Tela(KIT_L, KIT_A)
    x, base, l, _ = MESA[frente]
    sobra = 3 if frente == "leste" else 0            # a luz vem da esquerda
    camada.d.rectangle((x, base - 14, x + l - 1 + sobra, base - 2), fill=cor(CONTORNO, 90))
    camada.d.rectangle((x + 1, base - 1, x + l - 2 + sobra, base - 1), fill=cor(CONTORNO, 90))
    if sobra:
        camada.d.rectangle((x + l, 58, x + l + 2, base - 2), fill=cor(CONTORNO, 90))
    cx, cy = ASSENTO[frente]
    camada.d.ellipse((cx - 14, cy - 9, cx + 13, cy + 13), fill=cor(CONTORNO, 90))
    t.img.alpha_composite(camada.img)


def desenhar_mesa(t, frente):
    x, base, l, p = MESA[frente]
    fundo, y, chao = base - ALTURA_MESA - p, base - ALTURA_MESA - 2, base - 2
    t.ret(x + 1, fundo, l - 2, 1, CONTORNO)
    t.ret(x, fundo + 1, l, y - fundo + 4, CONTORNO)
    t.ret(x + 1, fundo + 1, l - 2, y - fundo - 1, MADEIRA)
    rnd = random.Random(5)
    for _ in range(11):                              # veios no sentido do comprimento
        v = rnd.randrange(3, 9)
        vx, vy = rnd.randrange(x + 3, x + l - 11), rnd.randrange(fundo + 3, y - 10)
        t.ret(vx, vy, *((v, 1) if l > p else (1, v)), MADEIRA_V)
    t.ret(x + 1, fundo + 1, l - 2, 1, MADEIRA_L)
    t.ret(x + 1, fundo + 1, 1, y - fundo - 1, MADEIRA_L)
    t.ret(x + 1, y, l - 2, 4, MADEIRA_S)
    t.ret(x + 1, y, l - 2, 1, MADEIRA_L)

    def painel(px, pl, altura=chao - y - 4):
        t.ret(px, y + 4, pl, altura, CONTORNO)
        t.ret(px + 1, y + 5, pl - 2, altura - 2, MADEIRA_E)
        t.ret(px + 1, y + 5, 1, altura - 2, MADEIRA_S)

    if frente == "norte":                            # painel de trás; no sul o vão é aberto
        painel(x + 7, l - 14, 7)
    if frente in ("sul", "norte"):
        painel(x + 1, 7), painel(x + l - 8, 7)
    else:                                            # lateral, recuada do lado da pessoa
        painel(x + (6 if frente == "oeste" else 1), l - 7)


def desenhar_monitor(t, frente):
    x0, base, _, p = MESA[frente]
    y0 = base - ALTURA_MESA - p
    if frente == "sul":
        x, y = 47, y0 + 22
        t.ret(x + 8, y - 2, 22, 5, MADEIRA_S)
        caixa(t, x + 4, y - 10, 26, 14, 18)
        caixa(t, x + 8, y, 18, 4, 2, CORES_BASE)
        caixa(t, x, y - 2, 34, 6, 24)
        t.ret(x + 3, y - 24, 28, 17, CONTORNO)
    elif frente == "norte":
        x, y = 47, y0 + 35
        t.ret(x + 6, y - 3, 26, 4, MADEIRA_S)
        caixa(t, x, y - 16, 34, 6, 24)
        caixa(t, x + 8, y - 1, 18, 10, 3, CORES_BASE)
        caixa(t, x + 4, y - 2, 26, 14, 18)
        for i in range(4):
            t.ret(x + 8, y - 17 + i * 2, 18, 1, PLASTICO_E)
        t.ret(x + 14, y - 7, 6, 3, CONTORNO)
    else:
        leste = frente == "leste"
        y = y0 + (64 if leste else 66)
        tubo, moldura = (33, 47) if leste else (81, 74)
        t.ret(tubo + 1, y - 10, 13, 10, MADEIRA_S)
        caixa(t, tubo + 2, y - 7, 11, 20, 3, CORES_BASE)
        caixa(t, tubo, y - 9, 14, 26, 18)
        for i in range(4):
            t.ret(tubo + 2 + i * 3, y - 22, 1, 9, PLASTICO_E)
        caixa(t, moldura, y - 3, 7, 34, 24)
        t.ret(moldura + (4 if leste else 2), y - 60, 1, 56, PLASTICO_E)   # emenda da moldura


def desenhar_tela(t, frente, ligada=False):
    """Vidro e luzes de ligado. Só a frente sul mostra a tela."""
    if frente != "sul":
        return
    x, y, l, a = TELA_MONITOR
    t.ret(x, y, l, a, TOPO_S)
    t.ret(x + 24, y + 18, 3, 1, BARRA_L if ligada else PLASTICO_E)       # luz do monitor
    t.ret(x - 21, y + 21, 2, 1, "#e0b04c" if ligada else METAL_E)        # luz do gabinete
    if ligada:
        for i, (dx, c) in enumerate(((8, VIDRO), (13, "#e0b04c"), (7, VIDRO_L), (11, CASACO_L), (4, VIDRO))):
            t.ret(x + (2 if i in (0, 4) else 5), y + 2 + i * 2, dx, 1, c)
    else:                                            # reflexo no vidro apagado
        for i in range(6):
            t.ret(x + 9 - i, y + 2 + i, 3, 1, TOPO)


def desenhar_gabinete(t, frente):
    _, base, _, p = MESA[frente]
    y0 = base - ALTURA_MESA - p
    if frente in ("sul", "norte"):
        x, y = (20, y0 + 28) if frente == "sul" else (92, y0 + 34)
        t.ret(x + 1, y - 2, 18, 4, MADEIRA_S)
        caixa(t, x, y, 16, 20, 22, CORES_METAL)
        if frente == "sul":
            t.ret(x + 2, y - 19, 12, 3, METAL_L)
            t.ret(x + 3, y - 18, 10, 1, CONTORNO)
            t.ret(x + 2, y - 14, 12, 1, METAL_E)
            t.ret(x + 3, y - 9, 3, 3, TOPO)
        else:
            t.ret(x + 3, y - 19, 9, 6, TOPO)
            t.ret(x + 3, y - 10, 4, 2, BARRA)
            t.ret(x + 9, y - 10, 3, 2, TOPO)
            t.ret(x + 3, y - 6, 9, 1, METAL_E)
            t.ret(x + 3, y - 4, 9, 1, METAL_E)
    else:
        leste = frente == "leste"
        x, y = (34, y0 + 91) if leste else (74, y0 + 20)
        t.ret(x + 1, y - 2, 20, 4, MADEIRA_S)
        caixa(t, x, y, 20, 16, 22, CORES_METAL)
        t.ret(x + (17 if leste else 0), y - 37, 3, 36, METAL_L)
        t.ret(x + (16 if leste else 3), y - 37, 1, 36, METAL_E)
        for i in range(4):
            t.ret(x + (4 if leste else 10), y - 17 + i * 2, 6, 1, METAL_E)


def desenhar_teclado_e_mouse(t, frente):
    _, base, _, p = MESA[frente]
    y0 = base - ALTURA_MESA - p
    if frente in ("sul", "norte"):
        sul = frente == "sul"
        x, y = 43, y0 + (34 if sul else 14)
        px, py = (85, y0 + 21) if sul else (29, y0 + 3)    # encostado no teclado
        pl, pa = 14, 12
        mx, my, ml, ma = px + (3 if sul else 6), py + 2, 5, 7
        t.ret(x + 1, y + 1, 43, 1, MADEIRA_S)
        caixa(t, x, y, 42, 9, 2, CORES_BASE)
        for i in range(13):
            for j in range(3):
                t.ret(x + 2 + i * 3, y - 10 + j * 3, 2, 2, PLASTICO_L)
        t.ret(x + 11, y - (4 if sul else 10), 20, 2, PLASTICO_L)
    else:
        leste = frente == "leste"
        x, y = (58 if leste else 60), y0 + (68 if leste else 70)
        px, py = (57 if leste else 60), y0 + (10 if leste else 70)
        pl, pa = 11, 14
        mx, my, ml, ma = px + 2, py + (7 if leste else 2), 7, 5
        t.ret(x + 1, y + 1, 10, 1, MADEIRA_S)
        caixa(t, x, y, 9, 42, 2, CORES_BASE)
        for i in range(13):
            for j in range(3):
                t.ret(x + j * 3 + (0 if leste else 1), y - 42 + i * 3, 2, 2, PLASTICO_L)
    t.ret(px, py, pl, pa, CONTORNO)
    t.ret(px + 1, py + 1, pl - 2, pa - 2, BARRA)
    t.ret(px + 1, py + 1, pl - 2, 1, BARRA_L)
    t.ret(mx - 1, my, ml + 2, ma, CONTORNO)
    t.ret(mx, my - 1, ml, ma + 2, CONTORNO)
    t.ret(mx, my, ml, ma, PLASTICO_L)
    # Divisão dos botões, do lado oposto à pessoa.
    if frente in ("sul", "norte"):
        t.ret(mx + 2, my if sul else my + 4, 1, 3, PLASTICO_E)
    else:
        t.ret(mx if leste else mx + 4, my + 2, 3, 1, PLASTICO_E)


def desenhar_assento(t, frente):
    """Base com rodízios, coluna e assento."""
    cx, cy = ASSENTO[frente]
    pes = [(round(cx - 1 + dx * i / 10), round(cy + dy * i / 10))
           for dx, dy in ((-11, 4), (11, 4), (-6, 9), (6, 9)) for i in range(11)]
    for x, y in pes:
        t.ret(x - 1, y - 2, 4, 4, CONTORNO)
    for x, y in pes:
        t.ret(x, y - 1, 2, 2, METAL_S)
    t.ret(cx - 3, cy, 6, 6, CONTORNO)
    t.ret(cx - 2, cy, 4, 5, METAL_E)
    t.ret(cx - 2, cy, 1, 5, METAL)
    l, p = (20, 16) if frente in ("sul", "norte") else (16, 20)
    caixa(t, cx - l // 2, cy + p // 2 - ALTURA_ASSENTO + 3, l, p, 3, CORES_ESTOFADO)


def desenhar_encosto(t, frente):
    cx, cy = ASSENTO[frente]
    if frente in ("sul", "norte"):
        y = cy + (0 if frente == "sul" else -21)
        t.ret(cx - 3, y, 6, 5, CONTORNO)
        t.ret(cx - 2, y, 4, 4, METAL_E)
        t.ret(cx - 2, y, 1, 4, METAL)
        caixa(t, cx - 10, y, 20, 3, 9, CORES_ESTOFADO)
    else:
        x = cx + (9 if frente == "leste" else -12)
        t.ret(x - (2 if frente == "leste" else 0), cy - 1, 5, 4, CONTORNO)
        t.ret(x - (2 if frente == "leste" else 0), cy, 5, 2, METAL_E)
        caixa(t, x, cy - 2, 3, 20, 9, CORES_ESTOFADO)


def desenhar_kit(frente):
    t = Tela(KIT_L, KIT_A)
    desenhar_sombras_do_kit(t, frente)

    if frente == "norte":                            # encosto atrás do assento
        desenhar_encosto(t, frente)
        desenhar_assento(t, frente)
    elif frente != "sul":
        desenhar_assento(t, frente)
        desenhar_encosto(t, frente)
    desenhar_mesa(t, frente)
    # Do fundo para a frente da tela.
    if frente in ("sul", "oeste"):
        desenhar_gabinete(t, frente)
        desenhar_monitor(t, frente)
        desenhar_tela(t, frente)
        desenhar_teclado_e_mouse(t, frente)
    else:
        desenhar_teclado_e_mouse(t, frente)
        desenhar_monitor(t, frente)
        desenhar_tela(t, frente)
        desenhar_gabinete(t, frente)
    if frente == "sul":                              # cadeira mais perto da câmera que a mesa
        desenhar_assento(t, frente)
        desenhar_encosto(t, frente)
    return t.img


def gerar_kit():
    folha = Image.new("RGBA", (KIT_L * len(FRENTES), KIT_A))
    for i, frente in enumerate(FRENTES):
        folha.paste(desenhar_kit(frente), (i * KIT_L, 0))
    folha.save(SAIDA / "kit-basico.png")


# --- Carro antigo ---------------------------------------------------------------
# Um quadro, parado na vertical, com a frente para a câmera. A área de 128x160 no
# piso começa em y = CARRO_TOPO; acima dela fica só a altura do carro. Os números
# abaixo são dentro da área, por isso a tampa do porta-malas tem y negativo.
CARRO_L, CARRO_A, CARRO_TOPO = 128, 182, 18
AZUL, AZUL_L, AZUL_S = CALCA, "#6d8bb5", CALCA_S
FERRUGEM, FERRUGEM_E = MADEIRA_V, MADEIRA_E


def desenhar_carro():
    t = Tela(CARRO_L, CARRO_A)

    def ret(x, y, l, a, c):
        t.ret(x, y + CARRO_TOPO, l, a, c)

    def par(x, y, l, a, c, direita=None):
        """O mesmo retângulo nos dois lados do carro."""
        ret(x, y, l, a, c)
        ret(128 - x - l, y, l, a, direita or c)

    def pol(pontos, c):
        t.d.polygon([(x, y + CARRO_TOPO) for x, y in pontos], fill=cor(c))

    def pol_par(pontos, c, direita=None):
        pol(pontos, c)
        pol([(127 - x, y) for x, y in pontos], direita or c)

    # Pneus e carroceria.
    par(23, 144, 14, 12, TOPO_S)
    par(24, 156, 12, 1, TOPO_S)
    ret(37, 144, 54, 9, CONTORNO)
    cantos = {-14: 9, -13: 6, -12: 4, -11: 3, -10: 2, -9: 2, -8: 1, -7: 1, -6: 1, 148: 1, 149: 2}
    cantos.update({y: 1 if y in (20, 21, 22, 23, 66, 67, 68, 69) else 2 for y in range(20, 70)})   # cintura
    for y in range(-14, 150):
        r = 18 + cantos.get(y, 0)
        ret(r, y, 128 - r * 2, 1, AZUL)
        ret(r, y, 2, 1, AZUL_L)
        ret(125 - r, y, 3, 1, AZUL_S)
    ret(27, -14, 74, 1, AZUL_L)

    par(14, 70, 5, 5, CONTORNO)                      # retrovisores
    par(15, 71, 3, 3, METAL), par(15, 71, 3, 1, METAL_L)

    # Porta-malas.
    ret(33, -11, 62, 1, AZUL_S)
    par(32, -10, 1, 18, AZUL_S)
    ret(34, -10, 60, 1, AZUL_L)

    # Portas: emendas vistas de cima, no ombro da carroceria.
    for y in (22, 44, 67):
        par(21, y, 4, 1, AZUL_S, CONTORNO)
    par(25, 8, 1, 68, AZUL_S)

    # Cabine: colunas, vidros laterais, para-brisa e teto.
    pol_par(((32, 6), (26, 7), (26, 75), (32, 52)), PLASTICO_S, PLASTICO_E)
    pol_par(((31, 12), (26, 21), (26, 69), (31, 51)), VIDRO_S, AZUL_S)
    pol_par(((31, 32), (26, 42), (26, 45), (31, 35)), PLASTICO_S, PLASTICO_E)
    for y in range(52, 76):                          # para-brisa, mais largo embaixo
        r = 32 - (y - 52) * 7 // 23
        ret(r - 1, y, 130 - r * 2, 1, CONTORNO)
        ret(r, y, 128 - r * 2, 1, METAL_L)
        ret(r + 2, y, 124 - r * 2, 1, VIDRO_S if y < 60 else VIDRO)
    ret(32, 52, 64, 2, TOPO_S)
    for i in range(14):                              # reflexo
        ret(50 - i // 2, 57 + i, 4, 1, VIDRO_L)
        ret(56 - i // 2, 57 + i, 1, 1, VIDRO_L)
    for y in range(6, 52):                           # teto
        r = 32 + {6: 5, 7: 3, 8: 2, 9: 1, 10: 1, 51: 1}.get(y, 0)
        ret(r - 1, y, 130 - r * 2, 1, CONTORNO)
        ret(r, y, 128 - r * 2, 1, PLASTICO)
        ret(r, y, 2, 1, PLASTICO_L)
        ret(125 - r, y, 3, 1, PLASTICO_S)
    ret(37, 5, 54, 1, CONTORNO)
    ret(37, 6, 54, 1, PLASTICO_L)
    par(40, 11, 1, 35, PLASTICO_S)
    ret(33, 50, 62, 2, PLASTICO_S)
    ret(33, 49, 62, 1, PLASTICO_L)

    # Capô entre os para-lamas, com vinco no meio.
    ret(25, 76, 78, 1, CONTORNO)
    ret(27, 77, 74, 2, AZUL_S)
    for x in range(40, 88, 4):
        ret(x, 78, 2, 1, CONTORNO)
    for x0, x1 in ((62, 46), (80, 66)):              # limpadores
        t.d.line((x0, 76 + CARRO_TOPO, x1, 72 + CARRO_TOPO), fill=cor(CONTORNO))
    ret(33, 80, 1, 49, AZUL_S), ret(34, 80, 1, 49, AZUL_L)
    ret(93, 80, 1, 49, AZUL_L), ret(94, 80, 1, 49, AZUL_S)
    ret(34, 80, 60, 1, AZUL_L)
    ret(62, 82, 1, 46, AZUL_L), ret(63, 82, 2, 46, METAL_L), ret(65, 82, 1, 46, AZUL_S)
    for i in range(18):                              # brilho
        ret(50 - i // 2, 84 + i, 4 if i < 12 else 3, 1, AZUL_L)
        if 3 < i < 14:
            ret(56 - i // 2, 84 + i, 1, 1, AZUL_L)

    # Frente: borda do capô, grade e faróis redondos.
    ret(18, 129, 92, 1, AZUL_L)
    ret(18, 130, 92, 20, AZUL_S)
    ret(40, 131, 48, 14, CONTORNO)
    ret(41, 132, 46, 12, METAL_E)
    for y in range(133, 144, 3):
        ret(41, y, 46, 1, METAL_L)
        ret(41, y + 1, 46, 1, TOPO_S)
    ret(61, 131, 6, 14, CONTORNO), ret(62, 132, 4, 12, METAL), ret(62, 132, 1, 12, METAL_L)
    par(36, 135, 3, 6, CONTORNO), par(37, 136, 2, 4, "#e0b04c")       # piscas
    for x in (22, 92):
        for margem, c in ((0, CONTORNO), (1, METAL_L), (3, TENIS)):
            y0 = 131 + CARRO_TOPO
            t.d.ellipse((x + margem, y0 + margem, x + 13 - margem, y0 + 13 - margem), fill=cor(c))
        ret(x + 7, 139, 3, 2, TENIS_S), ret(x + 4, 135, 3, 2, VIDRO_L)

    # Para-choque cromado, com garras e placa lisa.
    ret(17, 145, 94, 8, CONTORNO), ret(16, 146, 96, 6, CONTORNO)
    ret(17, 146, 94, 6, METAL)
    ret(17, 146, 94, 2, METAL_L)
    ret(17, 149, 94, 1, METAL_E), ret(17, 150, 94, 2, METAL_S)
    par(40, 144, 6, 10, CONTORNO), par(41, 145, 4, 8, METAL), par(41, 145, 1, 8, METAL_L, METAL)
    ret(54, 146, 20, 8, CONTORNO), ret(55, 147, 18, 6, PLASTICO), ret(55, 152, 18, 1, PLASTICO_S)

    sujar_carro(t, ret)
    t.contornar(CONTORNO)

    final = Tela(CARRO_L, CARRO_A)                   # sombra um pouco para a direita
    final.d.rectangle((20, 14 + CARRO_TOPO, 113, 157 + CARRO_TOPO), fill=cor(CONTORNO, 90))
    final.d.rectangle((23, 158 + CARRO_TOPO, 110, 158 + CARRO_TOPO), fill=cor(CONTORNO, 90))
    final.img.alpha_composite(t.img)
    return final.img


def sujar_carro(t, ret):
    """Poeira e ferrugem, só em alguns pontos. Nada cai fora do que já está pintado."""
    rnd = random.Random(1967)

    def salpico(x, y, l, a, quantidade, troca):
        """Respinga só sobre as cores de `troca`, para não sujar contornos."""
        for _ in range(quantidade):
            px, py = rnd.randrange(x, x + l), rnd.randrange(y, y + a) + CARRO_TOPO
            for i in range(rnd.choice((1, 2, 2, 3))):
                nova = troca.get("#%02x%02x%02x" % t.img.getpixel((px + i, py))[:3])
                if nova:
                    t.px(px + i, py, nova)

    poeira_azul = {AZUL: "#5f677a", AZUL_L: METAL_S, AZUL_S: "#5f677a"}
    salpico(33, 7, 62, 43, 24, {PLASTICO: PLASTICO_E})
    salpico(20, -12, 88, 18, 22, poeira_azul)
    salpico(20, 104, 88, 25, 50, poeira_azul)
    salpico(18, 130, 90, 14, 26, poeira_azul)
    for y in range(64, 75):                          # vidro empoeirado fora do alcance dos limpadores
        for x in range(28, 100):
            perto = min(math.hypot(x - 62, (y - 78) * 1.5), math.hypot(x - 80, (y - 78) * 1.5))
            if perto > 19 and (x + y * 2) % 5 == 0 and t.img.getpixel((x, y + CARRO_TOPO)) == cor(VIDRO):
                t.px(x, y + CARRO_TOPO, VIDRO_L)

    def ferrugem(x, y, *linhas):
        """Cada linha: # ferrugem, o ferrugem funda, . nada."""
        for j, linha in enumerate(linhas):
            for i, c in enumerate(linha):
                if c != ".":
                    ret(x + i, y + j, 1, 1, FERRUGEM if c == "#" else FERRUGEM_E)

    ferrugem(18, 113, "#..", "##.", "#o#", "#oo#", "##o##.#", "#o##", "###.#", "##", "#..#")     # para-lamas
    ferrugem(98, 121, "....#", "..###.#", ".##o##", "###oo###", ".#.####", "...#.##")
    ferrugem(72, 124, ".#...##", "###.#####", "##o###oo##.#", ".#####.##")                         # beira do capô
    ferrugem(105, 56, "..#", ".##", "#o#", "##", ".##", "..#")                                      # porta
    ferrugem(20, -6, "##.#", "#o##", "##", "#.#")                                                   # traseira
    ferrugem(92, 146, "..##.#", ".#o###", "#.##o#", "..#.#")                                        # para-choque
    ferrugem(23, 148, "#.##", "##o##.#", ".####", "..#")
    ferrugem(20, 141, "#", "##.#", "####")


def gerar_carro():
    desenhar_carro().save(SAIDA / "carro.png")


# --- Trabalhando no computador ---------------------------------------------------
# Folha do kit com o personagem já desenhado entre as partes da cadeira e da mesa.
# Linhas: as mesmas frentes do kit. Colunas: QUADROS_TRABALHO.
QUADROS_TRABALHO = (
    "em-pe", "sentando", "parado", "digitar-1", "digitar-2", "mouse-1", "mouse-2",
    "cocar-1", "cocar-2", "pensar-1", "pensar-2", "pensar-3",
)
# Pés ao lado da cadeira, antes de sentar e depois de levantar.
AO_LADO = {"sul": (42, 124), "oeste": (47, 110), "norte": (42, 92), "leste": (81, 110)}
# Cantos do balão de quem pensa, fora do desenho do computador.
BALAO = {"sul": (85, 69), "oeste": (20, 43), "norte": (78, 44), "leste": (93, 43)}
# Braços por frente: (esquerdo, direito) na tela; de lado, (o de trás, o da frente).
# Cada um é ombro, cotovelo e mão. Só os que mudam em relação a "parado" aparecem.
BRACOS = {
    "sul": {
        "parado": (((56, 105), (49, 103), (49, 96)), ((72, 105), (79, 103), (79, 96))),
        "digitar-1": (((56, 105), (49, 102), (51, 93)), None),
        "digitar-2": (None, ((72, 105), (79, 102), (77, 93))),
        "mouse-1": (None, ((74, 105), (83, 103), (89, 95))),
        "mouse-2": (None, ((74, 105), (84, 102), (91, 93))),
        "cocar-1": (None, ((72, 105), (80, 98), (73, 90))),
        "cocar-2": (None, ((72, 105), (80, 96), (71, 87))),
        "pensar": (None, ((72, 105), (79, 105), (73, 99))),
    },
    "norte": {
        "parado": (((56, 74), (46, 82), (44, 93)), ((72, 74), (81, 82), (84, 93))),
        "digitar-1": (((56, 74), (45, 80), (43, 90)), None),
        "digitar-2": (None, ((72, 74), (82, 80), (85, 90))),
        "mouse-1": (((55, 74), (45, 82), (38, 96)), None),
        "mouse-2": (((55, 74), (44, 81), (36, 94)), None),
        "cocar-1": (((56, 74), (48, 68), (54, 60)), None),
        "cocar-2": (((56, 74), (48, 66), (56, 57)), None),
        "pensar": (None, ((72, 75), (74, 78), (67, 71))),
    },
    "leste": {
        "parado": (((78, 74), (72, 78), (67, 75)), ((81, 75), (76, 83), (67, 83))),
        "digitar-1": (((78, 74), (72, 76), (66, 72)), None),
        "digitar-2": (None, ((81, 75), (76, 82), (66, 80))),
        "mouse-1": (((78, 72), (71, 65), (65, 56)), None),
        "mouse-2": (((78, 72), (71, 64), (63, 54)), None),
        "cocar-1": (None, ((81, 76), (91, 69), (85, 60))),
        "cocar-2": (None, ((81, 76), (91, 67), (83, 57))),
        "pensar": (None, ((81, 75), (77, 83), (72, 74))),
    },
}
BRACOS["oeste"] = {
    pose: tuple(b and tuple((127 - x, y) for x, y in b) for b in bracos)
    for pose, bracos in BRACOS["leste"].items()
}
BRACOS["oeste"]["mouse-1"] = (None, ((48, 82), (53, 91), (62, 99)))
BRACOS["oeste"]["mouse-2"] = (None, ((48, 82), (54, 91), (64, 101)))


def desenhar_braco(tela, pontos, atras):
    """Braço em dois trechos, com contorno próprio para aparecer sobre a mesa."""
    t = Tela(KIT_L, KIT_A)
    ombro, cotovelo, mao = pontos
    base, sombra = (CASACO_S, CASACO_S) if atras else (CASACO, CASACO_S)
    for (x0, y0), (x1, y1) in ((ombro, cotovelo), (cotovelo, mao)):
        passos = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(passos + 1):
            x, y = round(x0 + (x1 - x0) * i / passos), round(y0 + (y1 - y0) * i / passos)
            t.ret(x - 2, y - 1, 4, 3, base)
            t.ret(x - 2, y + 1, 4, 1, sombra)
    x, y = mao
    t.ret(x - 2, y - 2, 4, 4, PELE)
    t.ret(x - 2, y + 1, 4, 1, PELE_S)
    t.contornar(CONTORNO)
    tela.img.alpha_composite(t.img)


def desenhar_corpo_sentado(tela, frente, pose):
    """Tronco, pernas e cabeça em duas partes, para os braços ficarem entre elas."""
    direcao = {"sul": "norte", "norte": "sul"}.get(frente, "leste")
    cx, cy = ASSENTO[frente]
    mouse, pensar = pose.startswith("mouse"), pose.startswith("pensar")
    dx = {"sul": 2, "norte": -2}.get(frente, 0) if mouse else 0
    dy = {"leste": -2, "oeste": 6}.get(frente, 0) if mouse else 0

    def colar(t, x, y):
        t.contornar(CONTORNO)
        img = t.img.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if frente == "leste" else t.img
        tela.img.alpha_composite(img, (cx - 16 + x, cy - 43 + y))

    def corpo():
        t = Tela(QUADRO_L, QUADRO_A)
        if direcao == "leste":                       # coxa na horizontal, perna à frente do assento
            t.ret(12, 33, 13, 5, CALCA)
            t.ret(12, 37, 13, 1, CALCA_S)
            t.ret(21, 35, 4, 9, CALCA)
            t.ret(24, 35, 1, 9, CALCA_S)
            t.ret(21, 44, 5, 2, TENIS)
            t.ret(21, 46, 5, 1, TENIS_S)
            colar(t, 0, 0)                           # as pernas não acompanham o tronco
            t = Tela(QUADRO_L, QUADRO_A)
        desenhar_tronco(t, direcao, 0)
        colar(t, dx, dy)

    def cabeca():
        t = Tela(QUADRO_L, QUADRO_A)
        desenhar_cabeca(t, direcao, 7, pose == "pensar-3")
        inclinar = (-1 if frente in ("sul", "norte") else 0, -1) if pensar else (0, 0)
        colar(t, dx + inclinar[0], dy + inclinar[1])

    return corpo, cabeca


def desenhar_balao(t, frente, pontos):
    x, y = BALAO[frente]
    t.ret(x, y + 1, 15, 7, CONTORNO)
    t.ret(x + 1, y, 13, 9, CONTORNO)
    t.ret(x + 1, y + 1, 13, 7, TENIS)
    rabo = x + (1 if frente != "oeste" else 11)
    t.ret(rabo - 1, y + 9, 4, 2, CONTORNO), t.ret(rabo, y + 11, 2, 1, CONTORNO)
    t.ret(rabo, y + 8, 2, 3, TENIS)
    for i in range(3):
        t.ret(x + 2 + i * 4, y + 3, 3, 3, TOPO if i < pontos else TENIS_S)


def desenhar_trabalho(frente, pose):
    if pose in ("em-pe", "sentando"):
        return desenhar_subida(frente, pose)
    t = Tela(KIT_L, KIT_A)
    desenhar_sombras_do_kit(t, frente)
    corpo, cabeca = desenhar_corpo_sentado(t, frente, pose)
    chave = "pensar" if pose.startswith("pensar") else pose
    mudancas = BRACOS[frente][chave]
    atras, perto = (novo or base for novo, base in zip(mudancas, BRACOS[frente]["parado"]))
    na_cabeca = pose.startswith("cocar")

    if frente == "sul":
        desenhar_mesa(t, frente)
        desenhar_gabinete(t, frente)
        desenhar_monitor(t, frente)
        desenhar_tela(t, frente, ligada=True)
        desenhar_teclado_e_mouse(t, frente)
        desenhar_assento(t, frente)
        corpo()
        desenhar_braco(t, atras, False)
        if not na_cabeca:
            desenhar_braco(t, perto, False)
        cabeca()
        if na_cabeca:
            desenhar_braco(t, perto, False)
        desenhar_encosto(t, frente)
    elif frente == "norte":
        desenhar_encosto(t, frente)
        desenhar_assento(t, frente)
        corpo()
        cabeca()
        desenhar_mesa(t, frente)
        desenhar_teclado_e_mouse(t, frente)
        desenhar_braco(t, atras, False)
        desenhar_braco(t, perto, False)
        desenhar_monitor(t, frente)
        desenhar_gabinete(t, frente)
    else:
        desenhar_assento(t, frente)
        desenhar_encosto(t, frente)
        desenhar_mesa(t, frente)
        if frente == "oeste":
            desenhar_gabinete(t, frente)
            desenhar_monitor(t, frente)
            desenhar_teclado_e_mouse(t, frente)
        else:
            desenhar_teclado_e_mouse(t, frente)
            desenhar_monitor(t, frente)
            desenhar_gabinete(t, frente)
        desenhar_braco(t, atras, True)
        corpo()
        cabeca()
        desenhar_braco(t, perto, False)
    if chave == "pensar":
        desenhar_balao(t, frente, int(pose[-1]))
    return t.img


def desenhar_subida(frente, pose):
    """De pé ao lado da cadeira e a meio caminho do assento."""
    t = Tela(KIT_L, KIT_A)
    t.img.alpha_composite(desenhar_kit(frente))
    (x, y), (ax, ay) = AO_LADO[frente], ASSENTO[frente]
    olhar = "leste" if frente in ("sul", "norte") else "norte"
    if pose == "sentando":
        x, y = (x + ax) // 2, (y + ay) // 2 - (0 if frente == "norte" else 3)
        olhar = {"sul": "nordeste", "norte": "sudeste"}.get(frente, "nordeste")
    pessoa = desenhar_personagem(olhar)
    if frente == "leste" and pose == "sentando":
        pessoa = pessoa.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if pose == "em-pe":
        sombra = Tela(KIT_L, KIT_A)
        sombra.d.ellipse((x - 12, y - 4, x + 11, y + 3), fill=cor(CONTORNO, 90))
        t.img.alpha_composite(sombra.img)
    t.img.alpha_composite(pessoa, (x - 16, y - 43))
    if frente == "norte":                            # a mesa fica na frente de quem está atrás dela
        desenhar_mesa(t, frente)
        desenhar_teclado_e_mouse(t, frente)
        desenhar_monitor(t, frente)
        desenhar_gabinete(t, frente)
    elif frente == "sul" and pose == "sentando":
        desenhar_encosto(t, frente)
    return t.img


# Conteúdo do vidro: oito quadros de código e oito do jogo em teste.
def desenhar_codigo(passo):
    """A última linha é escrita em dois passos e o texto sobe; repete a cada 8."""
    _, _, l, a = TELA_MONITOR
    t = Tela(l, a, TOPO_S)
    linhas = ((2, 8, VIDRO), (5, 15, "#e0b04c"), (5, 10, VIDRO_L), (8, 13, CASACO_L))
    atual, metade = divmod(passo, 2)
    for i in range(6):
        x, largura, c = linhas[(atual + i) % 4]
        y = 2 + i * 2
        if i == 5:
            largura = largura if metade else largura // 2
            t.ret(x + largura + 1, y - 1, 1, 2, TENIS)   # cursor
        t.ret(x, y, largura, 1, c)
    return t.img


def desenhar_jogo(passo):
    """Um bonequinho corre e pula blocos; o cenário dá a volta em 8 passos."""
    _, _, l, a = TELA_MONITOR
    t = Tela(l, a, VIDRO)
    for x in range(-24, 48, 12):                     # morros ao fundo
        t.ret(x + 3 - passo * 3 // 2, 8, 6, 1, VIDRO_S), t.ret(x + 1 - passo * 3 // 2, 9, 10, 2, VIDRO_S)
    t.ret(0, 11, l, 1, BARRA_L), t.ret(0, 12, l, 3, MADEIRA_S)
    for x in range(-24, 72, 6):
        t.ret(x - passo * 3, 13, 2, 1, MADEIRA_E)
    pulo = (0, 0, 0, 1, 4, 6, 5, 2)[passo]
    for x in (24 - passo * 3, 48 - passo * 3):
        t.ret(x, 8, 3, 3, CALCA_S), t.ret(x, 8, 3, 1, AZUL_L)
        if not (x == 24 - passo * 3 and passo >= 5):
            t.ret(x, 3, 2, 2, "#e0b04c")             # moeda
    t.ret(6, 7 - pulo, 3, 2, PELE), t.ret(6, 7 - pulo, 3, 1, CABELO)
    t.ret(6, 9 - pulo, 3, 1, CASACO)
    t.ret(6 + passo % 2, 10 - pulo, 2, 1, CONTORNO)
    return t.img


def gerar_trabalho():
    folha = Image.new("RGBA", (KIT_L * len(QUADROS_TRABALHO), KIT_A * len(FRENTES)))
    for linha, frente in enumerate(FRENTES):
        for coluna, pose in enumerate(QUADROS_TRABALHO):
            folha.paste(desenhar_trabalho(frente, pose), (coluna * KIT_L, linha * KIT_A))
    folha.save(SAIDA / "kit-trabalhando.png")

    _, _, l, a = TELA_MONITOR
    folha = Image.new("RGBA", (l * 16, a))
    for i in range(8):
        folha.paste(desenhar_codigo(i), (i * l, 0))
        folha.paste(desenhar_jogo(i), ((i + 8) * l, 0))
    folha.save(SAIDA / "tela-monitor.png")


if __name__ == "__main__":
    SAIDA.mkdir(parents=True, exist_ok=True)
    gerar_personagem()
    gerar_piso()
    gerar_paredes()
    gerar_decoracao()
    gerar_kit()
    gerar_carro()
    gerar_trabalho()
    print("Arte gerada em", SAIDA)
