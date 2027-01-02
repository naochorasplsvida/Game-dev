# Estilo visual

Descreve a pixel art que já está no jogo. Tudo é gerado por `ferramentas/gerar_arte.py`; a HUD é em HTML e não segue este guia.

## Regenerar

`npm run arte` (precisa de Python com Pillow) refaz todos os arquivos de `src/assets`. Não edite os PNG à mão: a próxima geração apaga a mudança. Sem alterar o script, o resultado é sempre idêntico.

## Tamanhos

| Item | Pixels |
|---|---|
| Célula do piso | 32 × 32 |
| Placa de piso | 64 × 64 (três variações na folha) |
| Parede do fundo | 32 × 80, repetida |
| Personagem | quadro de 32 × 48, cerca de 38 de altura, linha dos pés em y = 43 |
| Kit de computador básico | folha de 512 × 144, quatro quadros de 128 × 144 |
| Carro | um quadro de 128 × 182 |

PNG com transparência, no tamanho nativo. Ampliar só com vizinho mais próximo.

## Perspectiva, contorno e luz

- **Perspectiva:** vista de cima com a frente aparente (3/4). No piso e na altura, 1 px vale 1 px: um objeto mostra o topo e, logo abaixo, a face voltada para a câmera. As laterais não aparecem.
- **Contorno:** 1 px em `#241b2e` em volta de personagens e móveis, com os cantos cortados. Sem anti-aliasing.
- **Luz:** do alto e da esquerda. Linha clara no topo e à esquerda; tom escuro à direita, na base e nas faces da frente.
- **Sombra no piso:** `#241b2e` com alfa 90. É a única transparência parcial em personagens e móveis.

## Paleta

Valem as cores do script. Use uma delas antes de criar outra.

| Uso | Base | Luz | Sombra | Borda ou extra |
|---|---|---|---|---|
| Contorno | `#241b2e` | | | |
| Pele | `#e8b088` | | `#c98a66` | |
| Cabelo | `#5a3630` | `#77493a` | `#43262a` | |
| Casaco, destaque laranja | `#de6b35` | `#f08c4e` | `#b54d2a` | |
| Calça, azul | `#44618c` | `#6d8bb5` | `#334a70` | |
| Tênis | `#f1ead9` | | `#c3b8ac` | |
| Piso | `#8f8c93` | `#9a979d` | `#85828a` | junta `#6f6b76` |
| Parede | `#e6d8b8` | `#efe4c9` | `#d1c09d` | |
| Barra da parede, estofado, verde | `#4b8783` | `#5b9a94` | `#3b6c6c` | |
| Topo das paredes, roxo | `#4a3d57` | `#5f5070` | `#372c43` | |
| Madeira dos móveis | `#c08a58` | `#e8b088` | `#96643f` | `#7b4f3a`, veios `#b0694b` |
| Madeira da janela | `#7b4f3a` | `#a06c4b` | `#573528` | |
| Plástico | `#e6d8b8` | `#f1ead9` | `#d1c09d` | `#c3b8ac` |
| Metal | `#a9b3bd` | `#c5ced4` | `#87919f` | `#6b7386`, `#5f677a`, `#98a2ae` |
| Vidro e tela | `#7fc4d8` | `#a9dbd7` | `#5fa8c8` | brilho `#c9ecec` |
| Amarelo | `#e0b04c` | | | |
| Mancha de óleo | `#5b5766` | `#7f7a94` | `#474253` | |
| Lado de fora | `#2b2a3d` | `#393750` | | `#302e43`, `#312f45`, `#33314a` |

## Ancoragem dos móveis

- A área ocupada no piso fica centralizada na largura do quadro e termina na mesma linha em todas as rotações. No kit: centro em x = 64 e borda de baixo em y = 140.
- O desenho sobe além da área por causa da altura, mas não passa dela para os lados nem para baixo, exceto 1 px de contorno.
- Folha com quatro quadros, conforme o lado em que a pessoa fica: sul, oeste, norte, leste. Cada rotação é desenhada, com os objetos nas mesmas posições em relação à pessoa.

## Kit de computador básico

Coordenadas dentro de cada quadro de 128 × 144. No script são `ASSENTO`, `TELA_MONITOR` e `MESA`.

| Frente | Área no piso (x, y, largura, altura) | Assento (x, y) | Vidro da tela (x, y, largura, altura) |
|---|---|---|---|
| Sul | 16, 76, 96, 64 | 64, 123 | 51, 61, 26, 15 |
| Oeste | 32, 44, 64, 96 | 48, 92 | não aparece |
| Norte | 16, 76, 96, 64 | 64, 92 | não aparece |
| Leste | 32, 44, 64, 96 | 80, 92 | não aparece |

- **Assento** é o centro da cadeira no piso, onde vai a linha dos pés (y = 43) do quadro do personagem. O assento fica 10 px acima do piso e o tampo da mesa, 14 px.
- **Ordem de desenho com alguém sentado**, de trás para a frente:
  - Sul: mesa e equipamentos, assento, personagem, encosto.
  - Norte: encosto, assento, personagem, mesa e equipamentos.
  - Leste e oeste: assento, personagem, encosto, mesa e equipamentos. Mãos sobre o teclado precisam vir depois da mesa.
- **Tela:** fica para dentro da moldura, então de lado e por trás o vidro não é desenhado. `kit-basico.png` sai com o monitor desligado: vidro escuro com reflexo e luzes apagadas. `desenhar_tela(..., ligada=True)` já desenha a tela com código, para a Etapa 4B.
- **Sem fios** em nenhuma vista.
- Mesa, tela, assento e encosto têm funções próprias no script e hoje são exportados juntos.

**Etapa 4B, decisão do dono:** a animação da tela (código, jogo em teste) só aparece quando a frente do monitor está visível, ou seja, na frente sul. Em qualquer rotação, um painel acima do computador mostra só o progresso do trabalho rápido ou do jogo. Sem ninguém usando, a tela fica desligada.

## Carro

`carro.png`, um quadro parado, com a frente para a câmera. Modelo inventado, no jeito dos anos 60: teto creme, faróis redondos, grade e para-choque cromados. Azul da calça na lataria, para não competir com o laranja da HUD nem com o amarelo das faixas.

- **Área no piso:** 128 × 160, de (0, 18) a (128, 178) no quadro. Âncora no meio da borda de baixo: x = 64, y = 178.
- **Acima da área:** a traseira sobe 15 px sobre o portão. Para os lados, nada passa da área.
- **Sólido:** x 17, y 0, 94 × 156, a partir do canto da área. Vai até a parede porque atrás do carro não cabe ninguém. Os retrovisores não colidem.
- **Profundidade:** linha y = 156 da área. Quem está com os pés abaixo dela cobre o carro.
- **Contorno de seleção:** como no kit, usar só os pixels opacos; a sombra tem alfa 90.
- **Ferrugem e poeira:** ferrugem `#b0694b` com fundo `#7b4f3a`, em poucos pontos; poeira em respingos de 1 a 3 px, sem cobrir contornos.
- **Mancha de óleo:** fica escondida sob o motor e só aparece quando o carro sai. Lugar no piso: 28 px à esquerda do meio da garagem, y = 96.
