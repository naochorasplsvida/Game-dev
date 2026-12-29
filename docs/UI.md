# Interface

Telas, estados, navegação e textos. As regras do jogo ficam no `GDD.md`.

Medidas em px CSS. "Toque" e "teclado" são os modos que a HUD já alterna com `body.toque`.

# Modo de construção (Etapa 2A)

## 1. Estados e transições

| Estado | O que aparece |
|---|---|
| **normal** | HUD atual e botão Construir |
| **construção** | Grade no piso, painel de canto com instrução, botão Sair. Sem direcional nem dica |
| **selecionado** | O mesmo, com contorno no móvel, nome dele no painel e HUD contextual |
| **movendo** | Móvel semitransparente, marcas no piso e painel de canto com situação, Girar, Cancelar e Confirmar. Sem HUD contextual |

| De | Ação | Para |
|---|---|---|
| normal | Construir ou B | construção |
| construção | Toque curto em um móvel; Tab até ele e Enter | selecionado |
| construção | Sair, B, Esc ou botão direito | normal |
| selecionado | Mover | movendo |
| selecionado | Fechar, toque curto em área livre, Esc ou botão direito (na garagem ou na HUD contextual) | construção |
| selecionado | Toque curto em outro móvel | selecionado (o outro) |
| selecionado | Toque curto no mesmo móvel | selecionado (nada muda, para um toque duplo não fechar) |
| selecionado | Sair ou B | normal |
| movendo | Confirmar ou Enter, posição válida | construção, com o aviso "Móvel posicionado." |
| movendo | Confirmar ou Enter, posição inválida | movendo, com o motivo em destaque |
| movendo | Cancelar, Esc ou botão direito | selecionado, com posição e rotação originais |
| movendo | Sair ou B | normal, com posição e rotação originais |
| movendo | Toque curto em qualquer lugar da garagem | movendo (nada muda) |

- **Esc e botão direito** voltam um nível por vez: movimento, seleção, modo. Se o painel Controles estiver aberto, Esc fecha só ele. O modo normal está na seção 11.
- **Sair no meio de um movimento é cancelar.** Não pede confirmação, porque nada se perde.
- **Soltar o móvel não confirma.** Só Confirmar ou Enter gravam a posição.
- Perder o foco da janela, `pointercancel` ou mudar o tamanho da tela encerra o arraste, não o movimento: o móvel fica na última célula, à espera.
- Ao soltar ou confirmar, vale o último ponto do ponteiro, mesmo que ainda não tenha sido desenhado.
- Entrar e sair do modo não mexe na câmera. Ao entrar, o personagem para e o direcional é solto. Ao sair, por qualquer caminho (Sair, B, Esc ou botão direito), uma tecla de andar que já estava pressionada só vale depois de solta.

## 2. Posições na tela

A HUD fixa usa duas colunas embaixo. Nada da construção ocupa o topo, reservado para dinheiro, semana e loja.

| Elemento | Regra única |
|---|---|
| Botão Construir / Sair | `right: 12`, `bottom: 164`, 8 px acima dos controles de câmera, em todas as telas. Construir tem 46 × 46; Sair tem 84 × 46 e cresce para a esquerda |
| Painel de canto | `left: 12`, `bottom: 12`, no lugar do direcional. Largura fixa de 240 |
| Painel de canto em tela baixa | Com `(orientation: landscape) and (max-height: 500px)`: largura de 126 e botões empilhados |
| Controles de câmera, dinheiro e ajuda | Não mudam |
| Direcional e dica inicial | Escondidos na construção. A dica volta ao sair, se ainda não tiver sido dispensada. No toque com a tela em pé, ela fica em `left: 12`, `bottom: 164`, ao lado do botão Construir |

As margens de enquadramento (`Hud.margens`) não mudam entre os estados. No toque com a tela em pé, a de baixo é de 218, para a garagem ficar acima do botão Construir. O painel de canto pode cobrir um pedaço do piso em janelas de computador mais quadradas; o jogador arrasta a câmera.

**Celular em pé (320 × 568), selecionado e movendo**

```
+--------------------------------+   +--------------------------------+
| [R$ 1.000]                 [?] |   | [R$ 1.000]                 [?] |
|                                |   |                                |
|     [ + Mover | x Fechar ]     |   |                                |
| +------------[####]----------+ |   | +----------------------------+ |
| |  garagem   [####]          | |   | |  garagem     [::::]        | |
| |  com grade                 | |   | |              [::::]        | |
| |                            | |   | |                v frente    | |
| +----------------------------+ |   | +----------------------------+ |
|                       [x Sair] |   |                       [x Sair] |
|                          [ + ] |   | ! Sem acesso ao          [ + ] |
| Kit de computador básico       |   |   computador                   |
| Toque em Mover para      [ - ] |   | [Girar][Cancelar]        [ - ] |
| mudar de lugar.          [[ ]] |   |        [Confirmar]       [[ ]] |
+--------------------------------+   +--------------------------------+
```

No painel real os três botões ficam em uma única linha.

**Celular deitado (568 × 320), movendo**

```
+------------------------------------------------------+
| [R$ 1.000]                                       [?] |
| ! Sem acesso   +-------------------------+           |
|   ao           |                         |  [x Sair] |
|   computador   |      [::::]             |           |
| [o Girar    ]  |      [::::]             |     [ + ] |
| [x Cancelar ]  |        v frente         |     [ - ] |
| [v Confirmar]  +-------------------------+     [[ ]] |
+------------------------------------------------------+
```

**Computador (1366 × 650), movendo**

```
+------------------------------------------------------------------+
| [R$ 1.000]   +----------------------------------+            [?] |
|              |                                  |                |
|              |            [::::]                |                |
|              |            [::::]                |                |
|              |              v frente            |       [x Sair] |
| v Pode ficar |                                  |          [ + ] |
|   aqui       |                                  |          [ - ] |
| [Girar][Cancelar][Confirmar]                    |          [[ ]] |
+------------------------------------------------------------------+
```

## 3. Componentes

Usam `.painel`, `.botao`, cores e fonte da HUD atual. Ícones no mesmo traço (24 × 24, linha 2).

**Botão Construir / Sair**
- Normal: ícone de martelo, `aria-label="Construir"`, `title="Construir (B)"`.
- Ativo: fundo `--destaque`, texto `#241b2e`, ícone X e a palavra "Sair", `aria-label="Sair da construção"`, `title="Sair da construção (B)"`.
- É um único botão, que troca de nome. Não use `aria-pressed`.

**Como se percebe o modo:** botão laranja "Sair", painel de canto, grade no piso e ausência do direcional. Nenhum depende só de cor.

**Painel de canto**
- Espaço interno de 10 (7 em tela baixa).
- Título: 16/20, peso 600. Texto: 14/20 em `--apoio` (13/17 em tela baixa). O nome do móvel ocupa até 3 linhas e depois termina em reticências.
- Ao mover, a linha de situação tem ícone e texto, 14/20, altura mínima de 40 (13/17 e 68 em tela baixa). A altura fixa impede que os botões mudem de lugar quando o texto muda.
- Botões na ordem Girar, Cancelar, Confirmar:
  - Padrão: ícone sobre o texto, 13/16, altura 56, colunas `0.9fr 1fr 1.1fr`, vão de 4.
  - Tela baixa: ícone ao lado do texto, altura 44, um por linha, vão de 4.
  - Girar e Cancelar: fundo `rgb(255 255 255 / 0.08)`. Confirmar: fundo `--destaque`, texto `#241b2e`.
- Confirmar bloqueado: sem fundo, contorno de 1 px e texto em `--apoio`. Use `aria-disabled="true"` e não `disabled`, com `aria-describedby` apontando para a situação. Acionado assim, não confirma: a linha de situação ganha fundo `rgb(255 255 255 / 0.1)` por 200 ms e o motivo é anunciado de novo.

**HUD contextual**
- Mover (fundo `--destaque`) e Fechar, cada um com ícone, texto e altura 46. Espaço interno de 4, vão de 2. Mede cerca de 205 × 56 e não muda com o zoom.

## 4. Posição da HUD contextual

Calcule a cada quadro, depois da câmera, com o retângulo visível do móvel na tela (desenho inteiro, não só a base) e coordenadas arredondadas.

1. Tente os lados nesta ordem: acima, abaixo, direita, esquerda. Distância de 10 do móvel, centralizada nele.
2. Se faltar espaço, deslize ao longo desse lado o mínimo necessário. O lado serve quando a HUD:
   - fica a 12 ou mais das bordas da tela;
   - fica a 8 ou mais de dinheiro, ajuda, Sair, câmera e painel de canto;
   - ainda alcança a linha central do móvel.
3. Mantenha o lado atual enquanto ele servir, para a HUD não pular durante o arraste da câmera.
   Entre os lugares que servem, prefira um que não cubra o personagem, deslizando ou mudando de lado. Se todos o cobrirem, vale o primeiro.
4. Se nenhum lado servir (zoom alto), use a posição "acima" presa à área livre, mesmo cobrindo parte do móvel:
   - padrão: esquerda 12, topo 66, direita 12, base 218;
   - tela baixa: esquerda 146, topo 66, direita 104, base 12.
5. Se o móvel sair totalmente da tela, esconda a HUD. A seleção continua e ela volta com o móvel.

## 5. Gestos

**Toque curto ou arraste.** É arraste quando o ponteiro se afasta mais de **8 px** do início (toque e caneta) ou **4 px** (mouse). Abaixo disso, ao soltar, é toque curto, sem limite de tempo. O arraste começa do ponto em que passou o limite, sem salto. Vale também no modo normal.

**O alvo é decidido ao encostar e não muda até soltar.**

| Onde começou | normal, construção, selecionado | movendo |
|---|---|---|
| No móvel | Câmera | Move o móvel |
| Em área livre | Câmera | Câmera |
| Mouse, botão do meio | Câmera | Câmera |
| Dois dedos | Pinça | Pinça |

- **Área de toque do móvel:** desenho inteiro mais a base, com no mínimo 44 × 44 na tela. Se dois se sobrepõem, vale o desenhado na frente.
- **Segundo dedo na garagem:** sempre vira pinça. Se o primeiro arrastava o móvel, ele para na última célula. O dedo que restar continua na câmera; para arrastar o móvel de novo é preciso levantar e encostar outra vez. Um gesto que teve dois dedos nunca conta como toque curto.
- **Botões da HUD**, todos, aceitam o segundo dedo: dá para girar ou dar zoom com um dedo enquanto o outro segura o móvel. Confirmar e Cancelar encerram o arraste.
- **Girar ou usar as setas com o móvel seguro**, tendo o arraste começado ou não, faz o ponteiro passar a segurá-lo no ponto em que está. O móvel não salta no movimento seguinte.
- **Botão direito** durante o arraste cancela o movimento, e soltar o esquerdo depois não faz nada. Bloqueie o menu do navegador no canvas e na HUD.
- **Dois toques seguidos em um botão que some** (Andar até, Cancelar, Fechar, Mover, Parar, Confirmar) valem por um. Por 400 ms, um toque na garagem a até 30 px de onde o botão foi acionado é ignorado; em qualquer outro ponto, continua valendo.
- **Cursor do mouse na garagem:** `pointer` onde um clique escolhe algo (piso e móveis no modo normal; móveis em construção e selecionado), `grab` no resto e `grabbing` durante o arraste.
- **Roda do mouse e botões de zoom** funcionam em todos os estados. Se o zoom mudar durante o arraste, o móvel continua sob o ponteiro.

**Dedo sobre o móvel: sem deslocamento.** O móvel mantém o ponto em que foi segurado. Levantá-lo acima do dedo faria ele saltar a cada ajuste fino. Em troca, as faixas da seção 6 aparecem além do dedo, soltar não confirma e a pinça aproxima a garagem.

**Limite do arraste.** O móvel pode passar da parede, para o motivo "Fora da garagem" fazer sentido, mas mantém ao menos uma coluna e uma linha sobre o piso. Vale também para o teclado.

**Borda da tela.** Com o móvel sendo arrastado e o ponteiro a menos de 40 px (toque) ou 24 px (mouse) da borda, a câmera anda para aquele lado e o móvel acompanha o ponteiro. A velocidade vai de 0 a 480 px/s conforme se aproxima da borda. Só acontece se o piso continuar para fora da tela daquele lado; com a garagem inteira visível, a câmera nunca anda sozinha. Para ao soltar.

## 6. Indicações na garagem

Desenhadas no piso, abaixo do móvel. Linhas com espessura em px de tela, sem mudar com o zoom.

| Indicação | Quando | Aparência |
|---|---|---|
| Grade | construção, selecionado, movendo | Linhas de 1 px, branco a 22% |
| Contorno do móvel | selecionado | 2 px `#f7efe2` com 2 px `#241b2e` por fora |
| Móvel | movendo | Desenho a 60% de opacidade |
| Base válida | movendo | Preenchimento `#7ddba3` a 35%, contorno **contínuo** de 2 px `#7ddba3` com 2 px `#241b2e` por fora |
| Base inválida | movendo | Preenchimento `#ff9d94` a 35% com **listras diagonais**, contorno **tracejado** de 2 px `#ff9d94` com 2 px `#241b2e` por fora |
| Faixas | movendo | Colunas e linhas da base estendidas até as paredes, branco a 10% |
| Lugar anterior | movendo, fora da posição original | Contorno pontilhado de 1 px `#f7efe2` |
| Frente | movendo | Célula de uso (em volta de `pontoDeUso`) com contorno e uma seta apontando para o móvel, em `#f7efe2` com borda `#241b2e`. Listrada como a base inválida quando o motivo é falta de acesso |

O contorno escuro é obrigatório: verde e vermelho sozinhos não têm contraste suficiente sobre o piso cinza.

Se o personagem estiver sob a base, a posição continua válida. Ao confirmar em um lugar ou rotação diferente, ele vai para o ponto livre mais próximo fora da área inteira do móvel, incluindo o piso ao lado da cadeira, para não parecer dentro dele. Só fica ao lado da cadeira se não houver outro lugar. Em empate, vai para a frente.

## 7. Situação ao mover

Uma por vez. A prioridade é a da tabela, igual à de `validarPosicao`.

| Validade | Texto | Ícone | Cor |
|---|---|---|---|
| `fora` | Fora da garagem | Triângulo com exclamação | `#ff9d94` |
| `ocupado` | Ocupado por outro móvel | Triângulo com exclamação | `#ff9d94` |
| `sem-acesso` | Sem acesso ao computador | Triângulo com exclamação | `#ff9d94` |
| `valido` | Pode ficar aqui | Marca de certo | `#7ddba3` |

Girar é sempre permitido, até em posição inválida.

`sem-acesso` também cobre o piso dividido em partes sem passagem. Com um só kit isso não acontece. Quando houver mais móveis, separe esse caso, com o texto "Bloqueia a passagem".

## 8. Teclado, foco e acessibilidade

| Tecla | Onde | Ação |
|---|---|---|
| B | Todos os estados | Entra ou sai da construção |
| Tab, Shift+Tab | Todos | Percorre botões e, na construção, móveis |
| Enter ou Espaço | Foco em um móvel ou botão | Seleciona o móvel ou aciona o botão |
| Setas ou WASD | movendo | Move uma célula; segurar repete no ritmo do sistema |
| R | movendo | Gira 90° em sentido horário |
| Enter | movendo, sem foco em um botão | Confirma |
| Esc | Todos | Volta um nível |
| C, H, +, − | Todos | Como hoje |

- Setas e WASD não fazem nada em construção e selecionado.
- Ignore a repetição de tecla em B, R, Enter e Esc. Isso evita que o mesmo Enter que aciona Mover já confirme o movimento.
- Ignore atalhos com Ctrl, Alt ou Meta e em campos de texto. Enter com foco em um botão aciona só esse botão.
- **Botões de zoom no limite:** use `aria-disabled="true"` e não `disabled`, que tiraria o foco. Acionados assim, não fazem nada.
- **Selecionar ou mover com o teclado:** se a base sair da tela ou ficar sob a HUD fixa, a câmera desliza o mínimo para mostrá-la.

**Móveis acessíveis.** Na construção, crie na HUD um `button` transparente por móvel, com o nome dele, sobre o desenho e com `pointer-events: none`. Ele recebe Tab e mostra o contorno de foco. Desative ao mover. Desde a Etapa 2B, existe também no modo normal (seção 17).

**Para onde vai o foco** (sempre com `preventScroll`):

| Momento | Foco |
|---|---|
| Selecionar | Mover |
| Fechar ou desfazer a seleção | Botão do móvel |
| Começar a mover | O próprio painel de canto (`tabindex="-1"`, `role="application"`, `aria-label="Posicionar móvel"`) |
| Clicar ou tocar em um botão da HUD ao mover, sem sair do movimento | Painel de canto, para Enter confirmar. Acionado pelo teclado, o foco fica no botão |
| Cancelar o movimento | Mover |
| Confirmar | Botão do móvel |
| Entrar e sair do modo | Botão Construir / Sair |

Ordem do Tab: Controles, Construir / Sair, câmera, móveis, HUD contextual, painel de canto.

**Leitor de tela.** Uma região oculta com `aria-live="polite"` anuncia os textos da seção 9. Ao mover, espere 300 ms sem mudança antes de anunciar.

**Menos animação.** Com `prefers-reduced-motion`: painéis aparecem sem transição, o fundo de destaque do motivo dura 1 s em vez de 200 ms, o móvel volta ao lugar sem deslizar e a câmera na borda usa velocidade constante de 240 px/s. Sem essa preferência, painéis surgem em 120 ms (opacidade) e o móvel cancelado volta em 150 ms.

**Contraste calculado:** textos verde e vermelho no painel, no mínimo 5:1; texto sobre `--destaque`, 6,7:1; contorno escuro sobre o piso, 4,9:1.

## 9. Textos finais

| Lugar | Teclado | Toque |
|---|---|---|
| Painel, construção | **Construção** / Clique em um móvel para mudá-lo de lugar. | **Construção** / Toque em um móvel para mudá-lo de lugar. |
| Painel, sem móveis | **Construção** / Nenhum móvel na garagem ainda. | igual |
| Painel, após confirmar (2 s, depois volta a instrução) | **Construção** / Móvel posicionado. | igual |
| Painel, selecionado | **Kit de computador básico** / Clique em Mover para mudar de lugar. | **Kit de computador básico** / Toque em Mover para mudar de lugar. |
| HUD contextual | Mover, Fechar | igual |
| Botões ao mover | Girar, Cancelar, Confirmar | igual |
| `title` desses botões | Girar (R), Cancelar (Esc), Confirmar (Enter) | sem uso |

**Só para leitor de tela**

| Momento | Texto |
|---|---|
| Entrar | Construção ligada. 1 móvel na garagem. / Construção ligada. 2 móveis na garagem. |
| Sair | Construção desligada. |
| Sair durante o movimento | Movimento cancelado. Construção desligada. |
| Selecionar | Kit de computador básico selecionado. |
| Começar a mover | Movendo Kit de computador básico. |
| Mudar de célula | Coluna 5, linha 3. Pode ficar aqui. (canto superior esquerdo da base, contando de 1; termina com a situação) |
| Girar | Frente para baixo. Pode ficar aqui. (sul: baixo; oeste: a esquerda; norte: cima; leste: a direita) |
| Cancelar | Movimento cancelado. O móvel voltou ao lugar. |
| Confirmar | Móvel posicionado. |

**Painel Controles.** Duas seções, sempre visíveis, com a rolagem que já existe.

| Teclado | |
|---|---|
| **Controles** | |
| Andar | WASD ou setas |
| Mover a câmera | Arraste com o mouse |
| Zoom | Roda do mouse ou + − |
| Ver a garagem toda | C |
| Abrir esta lista | H |
| **Na construção** | |
| Entrar e sair | B |
| Escolher um móvel | Clique, ou Tab e Enter |
| Mudar de lugar | Arraste, WASD ou setas |
| Girar | R |
| Confirmar | Enter |
| Cancelar ou voltar | Esc ou botão direito |

| Toque | |
|---|---|
| **Controles** | |
| Andar | Direcional na tela |
| Mover a câmera | Arraste com um dedo |
| Zoom | Pinça com dois dedos |
| Ver a garagem toda | Botão de enquadrar |
| **Na construção** | |
| Entrar e sair | Botão do martelo |
| Escolher um móvel | Toque nele |
| Mudar de lugar | Mover e arraste o móvel |
| Girar | Botão Girar |

## 10. Conferir depois de implementar

Em 320 × 568, 568 × 320, 390 × 844, 844 × 390, 1366 × 650 e 1280 × 720:

1. Nenhum painel se sobrepõe a outro nem sai da tela, com os quatro textos de situação.
2. Com o móvel em cada canto da garagem e nos zooms mínimo e máximo, a HUD contextual segue a seção 4.
3. Arrastar a câmera começando no móvel não o seleciona nem o move fora do estado movendo.
4. Pinça iniciada sobre o móvel, ao mover, não o tira da última célula.
5. Cancelar e Sair restauram posição e rotação exatas.
6. Todo o fluxo funciona só com teclado, com foco sempre visível.

# Andar até (Etapa 2B)

Só no modo normal. Reaproveita a HUD contextual, os gestos e os botões transparentes dos móveis da Etapa 2A.

## 11. Estados e transições

Existe um estado por vez.

| Estado | O que aparece |
|---|---|
| **livre** | HUD atual. O jogador anda com teclas ou direcional |
| **destino** | Marca no piso e HUD contextual com Andar até e Cancelar. O personagem está parado |
| **andando** | Marca no piso e botão Parar. Sem HUD contextual |

| De | Ação | Para |
|---|---|---|
| livre | Toque curto em um destino; Tab até um móvel e Enter | destino |
| livre, destino, andando | Toque duplo no chão (seção 12) | andando, até o novo ponto |
| destino | Andar até | andando |
| destino | Cancelar, Esc, botão direito (na garagem ou na HUD contextual) ou toque curto fora da garagem | livre |
| destino | Toque curto em outro destino | destino (o novo; marca e HUD mudam de lugar) |
| destino | Toque curto no mesmo móvel | destino (nada muda) |
| destino, andando | WASD, setas ou direcional fora da zona morta | livre, já andando pelo comando do jogador |
| andando | Chegar | livre |
| andando | Parar, Esc ou botão direito | livre, parado onde estiver |
| andando | Toque curto em outro destino | destino (o novo). O personagem para e espera a escolha |
| andando | Toque curto fora da garagem ou no móvel para onde já vai | andando (nada muda) |
| andando | Não há mais caminho | destino, com o aviso da seção 13 |
| destino, andando | Construir ou B | construção. A caminhada não volta ao sair |

- **Esc:** se o painel Controles estiver aberto, fecha só ele.
- **Comando manual em uso:** com uma tecla de andar ou o direcional acionado, toques curtos na garagem não abrem a HUD.
- **Se já estiver no destino,** Andar até termina na hora, como uma chegada.

## 12. O que o toque escolhe

Vale o toque curto da seção 5, solto com botão esquerdo, dedo ou caneta. Arrastar e pinçar continuam sendo da câmera, comecem onde começarem, e não abrem nem fecham a HUD.

Ordem de decisão:

| Onde tocou | Destino |
|---|---|
| **Móvel** (área de toque da seção 5) | `pontoDeUso`: a frente do computador, mesmo tocando atrás ou ao lado dele |
| **Personagem** | Não é alvo. Vale o que está atrás dele: móvel ou piso |
| **Piso** | O ponto tocado, onde ficarão os pés. Não encaixa na grade |
| **Parede ou fora da garagem** | Nenhum, salvo a tolerância abaixo |

**Ajuste ao ponto alcançável.** Fora de um móvel, use o ponto mais próximo que o personagem alcança a partir de onde está:

- **até 32 px do mundo (uma célula) do toque:** o destino passa a ser esse ponto. Isso cobre a beira do piso e a parede encostada nele, difíceis de acertar com o dedo;
- **mais longe, com o toque no piso:** HUD com o aviso de que não há caminho;
- **mais longe, fora do piso:** não é destino.

O ajuste acontece ao tocar, antes de abrir a HUD. A marca mostra sempre o lugar exato em que ele vai parar.

**Toque duplo no chão: ir direto.** O primeiro toque abre a HUD na hora, sem esperar para saber se virá outro. O segundo equivale a Andar até, para o destino que o primeiro marcou. Durante uma caminhada, o primeiro toque para o personagem, como sempre, e o segundo o põe a caminho do novo ponto.

| | Tempo entre os dois | Distância entre os dois |
|---|---|---|
| Mouse | até 500 ms | até 6 px |
| Dedo e caneta | até 400 ms | até 30 px |

- Vale o tempo e a distância de quem deu o primeiro toque. O tempo é contado de soltar a soltar.
- O segundo toque vale mesmo se cair sobre a HUD que o primeiro abriu: não aciona Cancelar nem outro botão dela.
- Um terceiro toque seguido no mesmo lugar não faz nada, para não parar o personagem.
- Se algo acontecer entre os dois (arrastar a câmera, mudar o zoom, cancelar, assumir com WASD), o segundo é um toque simples.
- Sem caminho, o segundo toque mantém o aviso na tela.
- Só no chão. No móvel, o toque duplo vale por um simples, porque o computador terá outras opções na Etapa 4.

## 13. HUD contextual do destino

Mesma aparência da seção 3: botões com altura 46, espaço interno de 4, vão de 2.

| Caso | Conteúdo |
|---|---|
| Há caminho | **Andar até** (primário, ícone de alfinete de mapa) e **Cancelar** (ícone X). Cerca de 255 × 56 |
| Não há caminho | Ícone de alerta e "Não há caminho até aqui", 14/18 em `#ff9d94`, em duas linhas (largura máxima do texto de 124, para a HUD caber em 320 px), e o botão **Fechar**. A marca do piso não aparece |

**Posição:** regras da seção 4, com estas diferenças:

- O retângulo de referência é a marca do piso. Em um móvel, é a união do desenho dele com a marca, para a HUD não cobrir nenhum dos dois.
- No aviso sem caminho, é a área que a marca teria no ponto tocado.
- O direcional visível também conta como HUD fixa.
- Se nenhum lado servir, em tela baixa a área livre é: esquerda 158, topo 66, direita 66, base 12. No padrão, a da seção 4.
- Se a referência sair da tela, a HUD some e volta com ela, como na seção 4. O destino continua escolhido.

**Etapa 4.** O clique no computador mostrará também outras opções. Por isso a HUD deve aceitar uma lista de botões por alvo e calcular a posição pelo tamanho real. Não crie agora opções, espaço vazio nem título.

**Celular em pé (320 × 568), destino e andando**

```
+--------------------------------+   +--------------------------------+
| [R$ 1.000]                 [?] |   | [R$ 1.000]                 [?] |
| +----------------------------+ |   | +----------------------------+ |
| | [kit]                      | |   | | [kit]                      | |
| |  [ Andar até | x Cancelar ]| |   | |                            | |
| |            ( O )           | |   | |      P ->  ( O )           | |
| |                 P          | |   | |                            | |
| +----------------------------+ |   | +----------------------------+ |
|                      [martelo] |   | [# Parar]            [martelo] |
|   .---.                  [ + ] |   |   .---.                  [ + ] |
|  (  o  )                 [ - ] |   |  (  o  )                 [ - ] |
|   '---'                  [[ ]] |   |   '---'                  [[ ]] |
+--------------------------------+   +--------------------------------+
```

**Celular deitado (568 × 320), andando**

```
+------------------------------------------------------+
| [R$ 1.000]     +-------------------------+       [?] |
|                | [kit]                   |           |
|                |                         | [martelo] |
|   .---.        |      P ->  ( O )        |     [ + ] |
|  (  o  )       |                         |     [ - ] |
|   '---'        +-------[# Parar]---------+     [[ ]] |
+------------------------------------------------------+
```

No computador é igual ao celular deitado, sem o direcional. `P` é o personagem e `( O )`, a marca.

## 14. Marca, caminhada e botão Parar

| Indicação | Quando | Aparência |
|---|---|---|
| Marca do destino | destino, andando | Anel achatado no piso, centrado no ponto dos pés. Largura: o maior entre 28 px de tela e 24 px do mundo; altura: 60% dela. Linha de 2 px `#f7efe2` com 2 px `#241b2e` por dentro e por fora. Fica na camada das marcas, abaixo de móveis e personagem |
| Contorno do móvel | destino e andando, se o alvo for um móvel | O mesmo do estado selecionado (seção 6). Mostra o alvo mesmo que o móvel esconda a marca |

- Ao surgir, a marca encolhe de 1,4 para o tamanho normal em 120 ms.
- O caminho não é desenhado: a garagem é pequena e a marca já mostra aonde ele vai.
- **Caminhada:** mesma velocidade e animação do modo manual.
- **Chegada:** marca, contorno e Parar somem juntos. No piso, o personagem mantém a última direção. Em um móvel, ele se vira para o móvel.
- **Sem avanço:** se ele ficar 0,5 s de jogo sem sair do lugar, refaça a rota uma vez. Se continuar parado, encerre e mostre o aviso sem caminho no destino.

**Botão Parar:** o equivalente visível do botão direito, em todas as plataformas.

- Fundo `--destaque`, texto `#241b2e`, peso 600, ícone de quadrado e a palavra "Parar". Cerca de 101 × 46.
- Fica no lugar da dica: centralizado, com `bottom: 12`; no toque com a tela em pé, em `left: 12`, `bottom: 164`, acima do direcional.
- Só existe enquanto ele anda. Aceita o segundo dedo, como os demais (seção 5).
- Quando some sozinho, porque o personagem chegou ou ficou sem caminho, um toque no lugar dele é ignorado por 400 ms. Assim, quem ia tocar em Parar não escolhe um destino sem querer.

**Dica inicial.** Passa a ensinar o toque (textos na seção 18). Some na primeira vez que a HUD de destino abre ou que o personagem anda, e não volta. Ao abrir a HUD, some sem esmaecer, para não ficar sob o botão Parar.

## 15. Câmera

- Não segue o personagem nem se mexe ao escolher destino, andar ou chegar.
- Arraste, zoom, pinça e enquadrar funcionam em todos os estados e não interrompem a caminhada. Marca e HUD acompanham a garagem.
- Exceção: ao escolher um móvel pelo teclado, a câmera desliza o mínimo para mostrá-lo, como na seção 8.

## 16. Interrupções

| Acontecimento | destino | andando |
|---|---|---|
| Janela perde o foco | Continua aberto | Continua andando |
| Aba escondida | Continua aberto | Congela e segue ao voltar |
| Tela muda de tamanho ou gira | HUD reposicionada | Continua andando |
| Abrir o painel Controles | Continua aberto, por baixo | Continua andando |
| Recomeçar a cena | Fecha, sem marca | Para, sem marca nem botão |

O destino não faz parte da `Partida`: ao recomeçar, o personagem está parado onde ficou.

## 17. Teclado, foco e acessibilidade

| Tecla | Onde | Ação |
|---|---|---|
| Tab, Shift+Tab | Todos | Percorre botões e móveis |
| Enter ou Espaço | Foco em um móvel | Abre a HUD dele |
| Enter ou Espaço | Foco em Andar até, Cancelar ou Parar | Aciona o botão |
| WASD ou setas | destino, andando | Assume o controle na hora |
| Esc | destino, andando | Cancela ou para |

- Escolher um ponto do piso exige mouse ou toque. No teclado, WASD já leva a qualquer lugar.
- **Repetição do Enter:** ignore também no modo normal. Sem isso, segurar Enter em Andar até acionaria Parar em seguida.

| Momento | Foco (com `preventScroll`) |
|---|---|
| Abrir a HUD ou trocar o destino | Andar até, ou Fechar se não houver caminho |
| Andar até | Parar |
| Cancelar, parar ou chegar, alvo móvel | Botão do móvel |
| Cancelar, parar ou chegar, alvo no piso | Nenhum elemento |
| WASD, setas ou direcional | Nenhum elemento |
| Jogador levou o foco para outro botão durante a caminhada | Não mexa ao chegar |

Ordem do Tab: Controles, Construir, câmera, móveis, HUD contextual, Parar.

**Anel de foco.** O jogo leva o foco aos botões também depois de um clique ou toque, mas o anel só aparece para quem usa o teclado: some ao usar mouse ou toque e volta com Tab ou Enter. Vale para toda a HUD, inclusive na construção.

**Leitor de tela.** A HUD é um `role="group"` com o nome do alvo; o foco já faz esse nome ser lido, sem anúncio extra. Os demais textos usam a região `aria-live` existente.

**Menos animação.** Com `prefers-reduced-motion`, a marca e a HUD surgem sem transição. A caminhada não muda.

## 18. Textos finais

| Lugar | Teclado | Toque |
|---|---|---|
| Dica inicial | Clique no chão ou use WASD para andar | Toque no chão para andar |
| HUD contextual | Andar até, Cancelar | igual |
| HUD sem caminho | Não há caminho até aqui / Fechar | igual |
| Botão da caminhada | Parar | igual |
| `title` dos botões | Andar até (Enter), Cancelar (Esc), Fechar (Esc), Parar (Esc) | sem uso |

**Só para leitor de tela**

| Momento | Texto |
|---|---|
| Nome da HUD, no piso | Destino no chão |
| Nome da HUD, em um móvel | Kit de computador básico |
| Começar a andar | Andando. |
| Chegar | Chegou. |
| Parar por botão, Esc ou botão direito | Parou. |
| Sem caminho | Não há caminho até aqui. |

Cancelar a HUD ou assumir com WASD não anuncia nada.

**Painel Controles.** Na primeira seção, logo depois de "Andar", entram três linhas:

| | Teclado | Toque |
|---|---|---|
| Andar até um lugar | Clique no chão ou no móvel | Toque no chão ou no móvel |
| Ir direto | Clique duplo no chão | Toque duplo no chão |
| Parar | Esc ou botão direito | Botão Parar |

## 19. Conferir depois de implementar

Nas mesmas telas da seção 10:

1. Tocar no centro e nos quatro cantos do piso e no kit, em cada rotação: a HUD não sai da tela nem cobre a HUD fixa ou o direcional. Repetir nos zooms mínimo e máximo.
2. Arrastar ou pinçar começando no piso, no kit ou no personagem não abre a HUD.
3. Tocar na parede encostada ao piso leva à beira dele. Tocar fora da garagem não abre nada e fecha a HUD aberta.
4. O personagem contorna o kit e para exatamente na marca. No kit, para na frente e virado para ele, nas quatro rotações.
5. Botão direito, Esc, Parar, WASD e direcional interrompem no meio do caminho, e o personagem fica onde está ou segue o novo comando.
6. Tocar em outro ponto durante a caminhada para o personagem e abre a HUD no novo lugar.
7. Mover a câmera, dar zoom e girar o aparelho não interrompem a caminhada.
8. Entrar na construção durante a caminhada para o personagem. Ao sair, ele não volta a andar.
9. Sem rota (forçada em teste), o personagem não anda e o motivo aparece.
10. Tab, Enter, Enter leva ao computador sem mouse. Segurar Enter não aciona Parar.
11. Recomeçar durante a caminhada não deixa marca, contorno nem botão.
12. Tocar na garagem com o direcional em uso não abre a HUD.
13. Toque duplo no chão leva direto até lá, parado ou andando. No móvel, só abre a HUD.
14. Tocar no lugar de Parar logo depois da chegada não abre a HUD.

## 20. Decisões do dono para a Etapa 4B

- **O computador deixa de ter "Andar até"** quando mostrar "Trabalhos rápidos" e "Criar jogo". Até lá continua, porque é a única opção dele. No chão, nada muda.
- **O painel acima do computador mostra só o progresso** do trabalho rápido ou da criação do jogo.
