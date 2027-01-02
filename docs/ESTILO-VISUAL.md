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
| Kit com o personagem trabalhando | folha de 1536 × 576, 12 colunas por 4 linhas de 128 × 144 |
| Tela do monitor | folha de 416 × 15, 16 quadros de 26 × 15 |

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
- **Tela:** fica para dentro da moldura, então de lado e por trás o vidro não é desenhado. `kit-basico.png` sai com o monitor desligado: vidro escuro com reflexo e luzes apagadas. Ligada, ela aparece nas folhas da seção "Trabalhando no computador".
- **Sem fios** em nenhuma vista.
- **Mouse:** o mousepad encosta no teclado, à direita da pessoa, para a mão alcançar sem esticar o braço.
- Mesa, tela, assento e encosto têm funções próprias no script, para o personagem ser desenhado entre eles.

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

## Trabalhando no computador

`kit-trabalhando.png` traz o kit com o personagem já desenhado entre a cadeira e a mesa. Durante o trabalho ela **substitui** o quadro do kit e esconde o personagem do jogo. Não há camadas para montar: âncora (64, 140), posição e profundidade são as do kit.

Linhas: sul, oeste, norte, leste, como no kit. Colunas e duração de cada quadro:

| Ação | Colunas | Duração | Repetição |
|---|---|---|---|
| Sentar | 0, 1, 2 | 120, 180, 200 ms | uma vez |
| Digitar | 3, 4 | 120 ms cada | 2 a 4 s |
| Mouse | 5, 6 | 330 ms cada | 2 a 3 s |
| Coçar a cabeça | 7, 8 | 160 ms cada | 4 vezes |
| Pensar | 9, 10, 11, 10 | 500, 500, 160, 500 ms | uma ou duas vezes |
| Levantar | 2, 1, 0 | 120, 180, 120 ms | uma vez |

A coluna 2 é o descanso, com as mãos no teclado, e serve também de quadro parado.

**Onde fica em pé.** Pés ao lado da cadeira, antes de sentar e depois de levantar. A coluna 0 o mostra exatamente ali, então a troca não dá salto.

| Frente | No quadro (x, y) | A partir do canto da área (x, y) | Olhando para | Rosto | Tela |
|---|---|---|---|---|---|
| Sul | 42, 124 | 26, 48 | leste | não | sim |
| Oeste | 47, 110 | 15, 66 | norte | perfil | não |
| Norte | 42, 92 | 26, 16 | leste | sim | não |
| Leste | 81, 110 | 49, 66 | norte | perfil | não |

**Tela.** `tela-monitor.png` é desenhada sobre o kit, em (51, 61) do quadro, só na frente sul e só das colunas 2 a 11. Quadros 0 a 7: código sendo escrito, 240 ms cada. Quadros 8 a 15: jogo inventado em teste, 110 ms cada. Os dois repetem sem emenda. O código anda enquanto ele digita e para quando ele coça a cabeça ou pensa; o jogo roda com o mouse.

**Espaço.** O balão de quem pensa passa até 12 px da área para o lado, no oeste e no leste. No norte, a cabeça e o balão sobem acima do kit, até y = 44 do quadro: o painel de progresso deve ficar acima disso.
