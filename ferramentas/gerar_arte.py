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

    l = p["tronco"]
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


if __name__ == "__main__":
    SAIDA.mkdir(parents=True, exist_ok=True)
    gerar_personagem()
    gerar_piso()
    gerar_paredes()
    gerar_decoracao()
    print("Arte gerada em", SAIDA)
