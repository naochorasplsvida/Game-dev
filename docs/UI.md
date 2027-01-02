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

A HUD fixa usa duas colunas embaixo. Nada da construção ocupa o topo, reservado para dinheiro, semana e menu geral.

| Elemento | Regra única |
|---|---|
| Botão Construir / Sair | `right: 12`, `bottom: 164`, 8 px acima dos controles de câmera, em todas as telas. Só com até 290 de altura (página ampliada a 250%) ele vai para a esquerda do menu, em `top: 12`, `right: 66`. Construir tem 46 × 46; Sair tem 84 × 46 e cresce para a esquerda |
| Painel de canto | `left: 12`, `bottom: 12`, no lugar do direcional. Largura fixa de 240 |
| Painel de canto em tela baixa | Com `(orientation: landscape) and (max-height: 500px)`: largura de 126 e botões empilhados |
| Controles de câmera, dinheiro, semana e menu | Não mudam. O menu some em movendo (seção 31) |
| Direcional e dica inicial | Escondidos na construção. A dica volta ao sair, se ainda não tiver sido dispensada. No toque com a tela em pé, ela fica em `left: 12`, `bottom: 164`, ao lado do botão Construir |

As margens de enquadramento (`Hud.margens`) não mudam entre os estados. No toque com a tela em pé, a de baixo é de 218, para a garagem ficar acima do botão Construir. O painel de canto pode cobrir um pedaço do piso em janelas de computador mais quadradas; o jogador arrasta a câmera.

**Celular em pé (320 × 568), selecionado e movendo**

```
+--------------------------------+   +--------------------------------+
| [R$ 1.000]                 (=) |   | [R$ 1.000]                     |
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
| [R$ 1.000]                                           |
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
| [R$ 1.000]   +----------------------------------+                |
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
   - fica a 8 ou mais de dinheiro, semana, menu, Sair, câmera e painel de canto;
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
- **Dois toques seguidos em um botão que some** (Andar até, Sair, Fechar, Mover, Parar, Confirmar) valem por um. Por 400 ms, um toque na garagem a até 30 px de onde o botão foi acionado é ignorado; em qualquer outro ponto, continua valendo. Cada toque ignorado reinicia o prazo, até 1,2 s depois do primeiro. Quando a tela inteira muda, vale a proteção da seção 22, que é o mesmo mecanismo.
- **Dois toques seguidos em Construir, em Sair ou no botão do menu** também valem por um, pela mesma regra: o botão continua no lugar, e o segundo desfaria o primeiro.
- **Cursor do mouse na garagem:** `pointer` onde um clique escolhe algo (piso e móveis no modo normal; móveis em construção e selecionado), `grab` no resto e `grabbing` durante o arraste.
- **Roda do mouse e botões de zoom** funcionam em todos os estados. Se o zoom mudar durante o arraste, o móvel continua sob o ponteiro.

**Dedo sobre o móvel: sem deslocamento.** O móvel mantém o ponto em que foi segurado. Levantá-lo acima do dedo faria ele saltar a cada ajuste fino. Em troca, as faixas da seção 6 aparecem além do dedo, soltar não confirma e a pinça aproxima a garagem.

**Limite do arraste.** O móvel pode passar da parede, para o motivo "Fora da garagem" fazer sentido, mas mantém ao menos uma coluna e uma linha sobre o piso. Vale também para o teclado.

**Borda da tela.** Com o móvel sendo arrastado e o ponteiro a menos de 40 px (toque) ou 24 px (mouse) da borda, a câmera anda para aquele lado e o móvel acompanha o ponteiro. A velocidade vai de 0 a 480 px/s conforme se aproxima da borda. Só acontece se o piso continuar para fora da tela daquele lado; com a garagem inteira visível, a câmera nunca anda sozinha. Para ao soltar.

**Acesso ao computador.** Uma posição só vale se o personagem alcançar a frente do computador e o lugar ao lado da cadeira em que ele se senta, em todos os computadores. O lugar sugerido para um kit novo evita a frente do carro, para não tampar os faróis; só a usa se não houver outro.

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
| Frente | movendo | Célula da frente (`frenteDe`) com contorno e uma seta apontando para o móvel, em `#f7efe2` com borda `#241b2e`. Listrada como a base inválida quando o motivo é falta de acesso |

O contorno escuro é obrigatório: verde e vermelho sozinhos não têm contraste suficiente sobre o piso cinza.

Se o personagem estiver sob a base, a posição continua válida. Ao confirmar em um lugar ou rotação diferente, ele vai para o ponto livre mais próximo fora da área inteira do móvel, incluindo o piso ao lado da cadeira, para não parecer dentro dele. Só fica ao lado da cadeira se não houver outro lugar. Em empate, vai para a frente.

## 7. Situação ao mover

Uma por vez. A prioridade é a da tabela, igual à de `validarPosicao`.

| Validade | Texto | Ícone | Cor |
|---|---|---|---|
| `fora` | Fora da garagem | Triângulo com exclamação | `#ff9d94` |
| `ocupado` | Ocupado por outro móvel | Triângulo com exclamação | `#ff9d94` |
| `no-carro` | O carro ocupa este lugar | Triângulo com exclamação | `#ff9d94` |
| `sem-acesso` | Sem acesso ao computador | Triângulo com exclamação | `#ff9d94` |
| `valido` | Pode ficar aqui | Marca de certo | `#7ddba3` |

Girar é sempre permitido, até em posição inválida.

`sem-acesso` também cobre o piso dividido em partes sem passagem. Com um só kit isso não acontece. Desde a Etapa 3 há vários móveis, e a seção 27 substitui esta tabela.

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

Ordem do Tab: a da seção 38.

**Leitor de tela.** Uma região oculta com `aria-live="polite"` anuncia os textos da seção 9. Ao mover, espere 300 ms sem mudança antes de anunciar.

**Menos animação.** Com `prefers-reduced-motion`: painéis aparecem sem transição, o fundo de destaque do motivo dura 1 s em vez de 200 ms, o móvel volta ao lugar sem deslizar e a câmera na borda usa velocidade constante de 240 px/s. Sem essa preferência, painéis surgem em 120 ms (opacidade) e o móvel cancelado volta em 150 ms.

**Contraste calculado:** textos verde e vermelho no painel, no mínimo 5:1; texto sobre `--destaque`, 6,7:1; contorno escuro sobre o piso, 4,9:1.

## 9. Textos finais

| Lugar | Teclado | Toque |
|---|---|---|
| Painel, construção | **Construção** / Clique em um móvel para mudá-lo de lugar. | **Construção** / Toque em um móvel para mudá-lo de lugar. |
| Painel, sem móveis | **Construção** / Nenhum móvel ainda. Compre um na loja. | igual |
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
| **destino** | Marca no piso e HUD contextual com Andar até e Sair. O personagem está parado |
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
| **Computador** ou **carro** (área de toque da seção 5) | Não é destino: abre as opções dele (seções 41 e 43). Ao trabalhar, o personagem vai a `pontoDeUso`, ao lado da cadeira |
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
| Há caminho | **Andar até** (primário, ícone de alfinete de mapa) e **Sair** (ícone X) |
| Não há caminho | Ícone de alerta e "Não há caminho até aqui", 14/18 em `#ff9d94`, em duas linhas (largura máxima do texto de 124, para a HUD caber em 320 px), e o botão **Sair**. A marca do piso não aparece |

**Posição:** regras da seção 4, com estas diferenças:

- O retângulo de referência é a marca do piso. Em um móvel, é a união do desenho dele com a marca, para a HUD não cobrir nenhum dos dois.
- No aviso sem caminho, é a área que a marca teria no ponto tocado.
- O direcional visível também conta como HUD fixa.
- Se nenhum lado servir, em tela baixa a área livre é: esquerda 158, topo 66, direita 66, base 12. No padrão, a da seção 4.
- Se a referência sair da tela, a HUD some e volta com ela, como na seção 4. O destino continua escolhido.

O computador e o carro usam a mesma HUD, com os botões deles.

**Celular em pé (320 × 568), destino e andando**

```
+--------------------------------+   +--------------------------------+
| [R$ 1.000]                 (=) |   | [R$ 1.000]                 (=) |
| +----------------------------+ |   | +----------------------------+ |
| | [kit]                      | |   | | [kit]                      | |
| |  [ Andar até |   x Sair   ]| |   | |                            | |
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
| [R$ 1.000]     +-------------------------+       (=) |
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
| Marca do destino | destino e andando, no piso | Anel achatado no piso, centrado no ponto dos pés. Largura: o maior entre 28 px de tela e 24 px do mundo; altura: 60% dela. Linha de 2 px `#f7efe2` com 2 px `#241b2e` por dentro e por fora. Fica na camada das marcas, abaixo de móveis e personagem |
| Contorno do móvel | destino e andando, se o alvo for um móvel | O mesmo do estado selecionado (seção 6), no lugar da marca, que ficaria meio escondida pela cadeira |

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
| Enter ou Espaço | Foco em Andar até, Sair ou Parar | Aciona o botão |
| WASD ou setas | destino, andando | Assume o controle na hora |
| Esc | destino, andando | Cancela ou para |

- Escolher um ponto do piso exige mouse ou toque. No teclado, WASD já leva a qualquer lugar.
- **Repetição do Enter:** ignore também no modo normal. Sem isso, segurar Enter em Andar até acionaria Parar em seguida.

| Momento | Foco (com `preventScroll`) |
|---|---|
| Abrir a HUD ou trocar o destino | Andar até, ou Sair se não houver caminho |
| Andar até | Parar |
| Sair, parar ou chegar, alvo móvel | Botão do móvel |
| Sair, parar ou chegar, alvo no piso | Nenhum elemento |
| WASD, setas ou direcional | Nenhum elemento |
| Jogador levou o foco para outro botão durante a caminhada | Não mexa ao chegar |

Ordem do Tab: a da seção 38.

**Anel de foco.** O jogo leva o foco aos botões também depois de um clique ou toque, mas o anel só aparece para quem usa o teclado: some ao usar mouse ou toque e volta com Tab ou Enter. Vale para toda a HUD, inclusive na construção.

**Leitor de tela.** A HUD é um `role="group"` com o nome do alvo; o foco já faz esse nome ser lido, sem anúncio extra. Os demais textos usam a região `aria-live` existente.

**Menos animação.** Com `prefers-reduced-motion`, a marca e a HUD surgem sem transição. A caminhada não muda.

## 18. Textos finais

| Lugar | Teclado | Toque |
|---|---|---|
| Dica inicial | Clique no chão ou use WASD para andar | Toque no chão para andar |
| HUD contextual | Andar até, Sair | igual |
| HUD sem caminho | Não há caminho até aqui / Sair | igual |
| Botão da caminhada | Parar | igual |
| `title` dos botões | Andar até (Enter), Sair (Esc), Parar (Esc) | sem uso |

**Só para leitor de tela**

| Momento | Texto |
|---|---|
| Nome da HUD, no piso | Destino no chão |
| Nome da HUD, em um móvel | Kit de computador básico |
| Começar a andar | Andando. |
| Chegar | Chegou. |
| Parar por botão, Esc ou botão direito | Parou. |
| Sem caminho | Não há caminho até aqui. |

Sair da HUD ou assumir com WASD não anuncia nada.

**Painel Controles.** Na primeira seção, logo depois de "Andar", entram três linhas:

| | Teclado | Toque |
|---|---|---|
| Andar até um lugar | Clique no chão | Toque no chão |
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

O projeto dessas telas está nas seções 42 a 51.

- **O computador não tem "Andar até".** Tem "Trabalhos rápidos" e "Criar jogo", este apagado até a Etapa 4C. No chão, nada muda.
- **O painel acima do computador mostra só o progresso** do trabalho rápido ou da criação do jogo.

# Loja (Etapa 3)

## 21. Botão da loja e topo da HUD

Desde a Etapa 4A, a loja é um item do menu geral. O topo da HUD, o destaque com a garagem vazia e o texto da segunda dica estão na seção 31. Continua valendo daqui:

- Um saldo com mais de 10 caracteres usa letra 14 e menos espaço interno. Até 340 px de largura, perde também o ícone.
- A segunda dica vem depois que a dica de andar some, só no estado livre e com a garagem vazia. Esconde-se enquanto Parar, a HUD contextual, um recado (seção 26), a construção ou uma janela grande estiverem na tela, e volta depois. Acaba, com o destaque, quando o primeiro móvel é colocado.

## 22. Estados e transições

| Estado | O que aparece |
|---|---|
| **consultando** | Loja aberta, com o botão Comprar |
| **confirmando** | Loja aberta; o rodapé mostra o saldo depois da compra, Cancelar e Confirmar compra |
| **colocando** | Estado movendo (seção 1) com um kit comprado que ainda não tem lugar |
| **perguntando** | O mesmo, com a pergunta "Desistir da compra?" no painel de canto |

| De | Ação | Para |
|---|---|---|
| livre, destino, andando, construção, selecionado | Loja no menu geral, ou L | consultando |
| consultando | X, L, Esc, botão direito ou toque fora do painel | Onde estava: modo normal (livre) ou construção (sem seleção) |
| consultando | Comprar, permitido | confirmando |
| consultando | Comprar, bloqueado | consultando, com o motivo em destaque |
| confirmando | Cancelar, Esc, botão direito, toque fora do painel ou escolher um produto | consultando |
| confirmando | X ou L | Loja fechada, sem comprar |
| confirmando | Confirmar compra | colocando. É só aqui que o dinheiro e a unidade são descontados |
| colocando | Confirmar ou Enter, posição válida | Onde estava antes da loja: modo normal ou construção |
| colocando | **Desistir da compra** | Onde estava, com o dinheiro e a unidade devolvidos |
| colocando | Esc, botão direito ou B | perguntando |
| perguntando | Continuar, Esc, botão direito ou B | colocando, na mesma posição |
| perguntando | Desistir | O mesmo que Desistir da compra |

**Ao abrir:** a caminhada e a HUD de destino terminam e não voltam, a seleção de móvel se desfaz, o painel Controles fecha, o arraste da câmera acaba e as teclas e o direcional são soltos. No estado movendo, L não faz nada.

**Com a loja aberta:**

- a garagem continua visível atrás, parada, sob um fundo `rgb(15 10 25 / 0.6)` que recebe todos os toques;
- nenhum comando da garagem funciona: andar, construir, girar, câmera, zoom, Controles. Bloqueie em um só ponto;
- o tempo do jogo para, incluindo a reposição;
- perder o foco, esconder a aba ou girar o aparelho mantém a loja aberta e no mesmo estado. Recomeçar a cena a fecha.

**Proteção contra toque duplo.** Ao abrir ou fechar a loja, mudar entre consultando e confirmando, ou entrar e sair de colocando e perguntando, ignore por **400 ms** todo clique, toque ou Enter nos botões da HUD e na garagem. Vale o instante em que o toque começou. **Cada toque repetido reinicia os 400 ms:** quem aperta sem parar avança um passo só e precisa de uma pausa para o próximo. Repetido é o toque a até 30 px do último dado antes da mudança, e todo Enter. Sem isso, apertar Enter seguidamente compraria e colocaria o kit em cerca de 1 s. Sem a proteção, o segundo toque cairia em Fechar, em Confirmar compra ou em Desistir da compra, que surgem perto do mesmo lugar. Além disso, só confirmando aceita a compra, e a primeira aceita já muda o estado.

Um toque em outro lugar não é repetição, e não pode se perder:

| Onde | Em outro lugar | No mesmo lugar |
|---|---|---|
| Botões que avançam, pagam ou fecham | Ignorado só nos primeiros 400 ms, sem reiniciar | Ignorado até haver uma pausa de 400 ms |
| Garagem, teclas de número, somas e Máximo, que se desfazem sem custo | Vale na hora | Ignorado até uma pausa de 400 ms ou 1,2 s depois da mudança, o que vier antes |

## 23. Painel da loja

Fundo `#211b2d`, opaco: a 97%, o dinheiro e os botões de trás apareciam sob o título. Cantos e borda de `.painel`. As partes são: cabeçalho, prévia, informações, lista e rodapé.

| Formato | Quando | Painel | Distribuição |
|---|---|---|---|
| **Largo** | largura de 700 ou mais e altura acima de 500 | 720 de largura, centralizado, altura do conteúdo até 560 | Duas colunas: prévia e informações, com o rodapé embaixo; lista à direita, com 250 |
| **Tela baixa** | `(orientation: landscape) and (max-height: 500px)` | A 8 das bordas, até 720 de largura | Duas colunas: prévia e informações; lista à direita, com 196. Rodapé na largura toda, em uma linha |
| **Estreito** | os demais | A 8 das bordas e encostado embaixo, até 480 de largura, altura do conteúdo | Uma coluna: prévia, informações, lista e rodapé |

- **Rolagem:** cabeçalho e rodapé ficam fixos. No estreito, o meio rola inteiro; nos outros, cada coluna rola sozinha. Enquanto houver conteúdo abaixo, mostre um esmaecido de 16 px na borda de baixo. A área que rola recebe Tab.
- **Cabeçalho:** 54 de altura (48 em tela baixa). "Loja" em 18/600, "Saldo: R$ 1.000" em 15 e o botão X de 46 × 46. O saldo fica aqui porque o painel pode cobrir o da HUD.

**Celular em pé (320 × 568): consultando e confirmando**

```
+--------------------------------+   +--------------------------------+
| Loja       Saldo: R$ 1.000 [x] |   | Loja       Saldo: R$ 1.000 [x] |
|--------------------------------|   |--------------------------------|
| +--------+  Kit de             |   | +--------+  Kit de             |
| | prévia |  computador         |   | | prévia |  computador         |
| |        |  básico             |   | |        |  básico             |
| +--------+  R$ 300             |   | +--------+  R$ 300             |
| Um computador simples, com ... |   | Um computador simples, com ... |
| Estoque    5 de 5              |   | Estoque    5 de 5              |
| Reposição  Na semana 8         |   | Reposição  Na semana 8         |
| Inclui     Mesa, monitor, ...  |   | Inclui     Mesa, monitor, ...  |
| Tamanho    3 × 2 quadrados ... |   | Tamanho    3 × 2 quadrados ... |
| Computadores                   |   | Computadores                   |
| [mini] Kit de computador       |   | [mini] Kit de computador       |
|--------------------------------|   |--------------------------------|
| [     Comprar por R$ 300     ] |   | Saldo depois da compra: R$ 700 |
|                                |   | [Cancelar] [Confirmar compra]  |
+--------------------------------+   +--------------------------------+
```

**Celular deitado (568 × 320): sem saldo**

```
+------------------------------------------------------+
| Loja                          Saldo: R$ 100      [x] |
|-----------------------------------+------------------|
| +--------+ Kit de computador      | Computadores     |
| | prévia | básico                 | [mini] Kit de    |
| |        | R$ 300                 |        computador|
| +--------+ Um computador ...      |        básico    |
| Estoque    4 de 5                 |        R$ 300    |
| Reposição  Na semana 8            |                  |
|-----------------------------------+------------------|
| ! Faltam R$ 200              [ Comprar por R$ 300 ]  |
+------------------------------------------------------+
```

**Computador (1280 × 720): confirmando**

```
        +------------------------------------------------+
        | Loja                    Saldo: R$ 1.000    [x] |
        |--------------------------------+---------------|
        | +------------+  Kit de         | Computadores  |
        | |            |  computador     | [mini] Kit de |
        | |   prévia   |  básico         |    computador |
        | |            |  R$ 300         |    básico     |
        | +------------+                 |    R$ 300     |
        | Um computador simples, com ... |               |
        | Estoque ... Reposição ...      |               |
        | Inclui ...  Tamanho ...        |               |
        |--------------------------------|               |
        | Saldo depois da compra: R$ 700 |               |
        | [ Cancelar ][Confirmar compra] |               |
        +--------------------------------+---------------+
```

## 24. Prévia, informações e lista

**Arte.** Só `kit-basico.png`, com `image-rendering: pixelated` e fundo `#8e8b92`, a cor média do piso. Não falta nada do designer.

| Uso | Recorte do quadro `sul` | Escala |
|---|---|---|
| Prévia no formato largo | 96 × 96 a partir de (16, 41) | 2, em caixa de 208 × 208 |
| Prévia nos outros | igual | 1, em caixa de 104 × 104 |
| Miniatura da lista | 48 × 48 a partir de (40, 39): o monitor | 1 |

**Informações,** nesta ordem, para o estoque e a reposição aparecerem sem rolar em 568 × 320:

| Campo | Conteúdo |
|---|---|
| Nome | Kit de computador básico (17/22, 600) |
| Preço | R$ 300 (20/28, 600, em `--destaque`) |
| Descrição | Um computador simples, com mesa e cadeira, para começar na garagem. (14/20) |
| Estoque | 5 de 5 |
| Reposição | Na semana 8 |
| Inclui | Mesa, monitor, mouse, teclado, gabinete e cadeira |
| Tamanho | 3 × 2 quadrados do piso |

Em tela baixa, a descrição fica ao lado da prévia, sob o preço, com nome 16/20, preço 18/24 e descrição 14/18. É o que faz Estoque e Reposição caberem em 568 × 320. Os rótulos usam `--apoio`.

**Reposição.** Mostra a semana em que as unidades voltam (seção 32). Aparece sempre, mesmo com o estoque cheio.

**Lista.** Vertical, com o nome da categoria como título de texto ("Computadores"), não como botão. Categorias sem produto não aparecem.

- Cada item é um botão com pelo menos 64 de altura: miniatura, nome e preço. Sem estoque, "Esgotado" entra no lugar do preço, e o item continua podendo ser escolhido.
- **Selecionado:** borda de 2 px em `--destaque`, fundo `rgb(255 255 255 / 0.08)` e um selo de certo de 20 × 20 no canto da miniatura. `aria-current="true"`.
- Ao abrir, o primeiro produto já está selecionado. Escolher outro leva a rolagem ao topo.

## 25. Rodapé: comprar e confirmar

Botões com altura 48. Lado a lado, Cancelar e Confirmar compra dividem a largura em 1 para 1,7. Em tela baixa, os botões ficam à direita, com a largura do texto. No máximo um motivo por vez.

| Situação | Linha | Botões |
|---|---|---|
| Pode comprar | nenhuma | **Comprar por R$ 300** (primário, largura toda) |
| Esgotado (tem prioridade: ter dinheiro não resolveria) | Alerta: "Esgotado. Mais unidades na semana 8" | Comprar por R$ 300, bloqueado |
| Sem saldo | Alerta: "Faltam R$ 200" | Comprar por R$ 300, bloqueado |
| Confirmando | "Saldo depois da compra: **R$ 700**" | **Cancelar** (fundo `rgb(255 255 255 / 0.08)`) e **Confirmar compra** (primário) |

- Alerta: ícone de triângulo e texto 14/20 em `#ff9d94`, sempre visível, sem esperar o toque.
- Bloqueado: aparência e `aria-disabled` da seção 3. Acionado, destaca a linha e repete o motivo.
- Com um kit já comprado antes, nada muda e não há aviso.
- Se a regra recusar a compra ao confirmar, volte a consultando com o motivo. Nada é descontado.

## 26. Da compra à colocação

1. A loja fecha, a construção liga e o kit já aparece semitransparente em um lugar **válido**, o mais perto possível do personagem, sem cobri-lo e com a frente para baixo (`sugerirLugar`). Se esse lugar estiver fora da tela ou sob a HUD, a câmera desliza o mínimo.
2. O saldo da HUD muda na hora. O painel do dinheiro ganha uma borda de 2 px em `--destaque` por 1 s. O mesmo ocorre na devolução. O número não corre.
3. Valem os gestos, teclas, marcas e situações do estado movendo. Não há contorno de lugar anterior.

**Painel de canto ao colocar**

| Parte | Regra |
|---|---|
| Situação | Até a primeira mudança de posição ou rotação, se o lugar for válido: ícone de mover e "Arraste para escolher o lugar". Depois, a da seção 27 |
| Botões, padrão | Primeira linha: Girar e Confirmar, 56 de altura, colunas `1fr 1.2fr`. Segunda linha: **Desistir da compra**, largura toda, 44 de altura |
| Botões, tela baixa | Girar, Confirmar e Desistir da compra, empilhados, 44 cada um. Desistir vai sem ícone, em duas linhas |

O painel mede 240 × 172, ou 126 × 228 em tela baixa. **O botão Sair some** ao colocar: ficaria sob o painel em 320 px, e a saída visível já é Desistir da compra.

**Para ninguém desistir sem querer.** Esc, botão direito e B são gestos de reflexo. Ao colocar, eles não desfazem a compra: abrem a pergunta no próprio painel. O botão Desistir da compra desfaz direto, porque o nome já diz o que faz e nada se perde.

| Parte da pergunta | Conteúdo |
|---|---|
| Título | Desistir da compra? |
| Texto | Você recebe R$ 300 de volta. |
| Botões | **Continuar** (primário) e **Desistir** |

Enquanto a pergunta está aberta, o kit não se move nem gira e o arraste em curso termina. A câmera continua livre. É um estado só da interface: as regras não precisam dele.

**Depois.** O jogador volta para onde estava antes da loja.

| Fim | De volta ao modo normal | De volta à construção |
|---|---|---|
| Colocado | Aviso "Móvel posicionado." | Painel de canto, como na seção 9 |
| Desistiu | Aviso "Compra desfeita. R$ 300 devolvidos." | O mesmo texto no painel de canto |

**Aviso:** aparência e lugar da dica, em até duas linhas, por 4 s. Some antes se o personagem andar, uma HUD contextual abrir ou outro modo começar. No toque, a largura máxima é 242 com a tela em pé e a da tela menos 320 com ela deitada, para não cobrir o direcional.

Recomeçar a cena ao colocar desfaz a compra, sem aviso.

## 27. Mais de um móvel

Substitui a tabela da seção 7. A prioridade é a ordem das linhas.

| Caso | Texto |
|---|---|
| A compra não cabe em nenhum lugar (`semLugar`), com a posição inválida | Não cabe na garagem |
| `fora` | Fora da garagem |
| `ocupado` | Ocupado por outro móvel |
| `no-carro` | O carro ocupa este lugar |
| Frente do próprio móvel sem acesso | Sem acesso ao computador |
| Frente de outro móvel sem acesso | Bloqueia outro computador |
| Piso dividido em partes sem passagem | Bloqueia a passagem |
| `valido` | Pode ficar aqui |

- Os três casos de acesso têm textos diferentes porque o errado faria o jogador girar o móvel que já está certo.
- Em "Bloqueia outro computador", a célula da frente do móvel prejudicado também aparece listrada (seção 6).
- Em "Não cabe na garagem", Desistir da compra continua disponível.
- Com dois móveis ou mais do mesmo tipo, o nome lido pelo leitor de tela ganha a posição: "Kit de computador básico, coluna 2, linha 1".

## 28. Teclado, foco e acessibilidade

| Tecla | Onde | Ação |
|---|---|---|
| L | livre, destino, andando, construção, selecionado | Abre a loja |
| L | Loja aberta | Fecha a loja, sem comprar |
| Tab, Shift+Tab | Loja aberta | Percorre só a loja: X, itens, área que rola, botões do rodapé |
| Enter ou Espaço | Loja aberta | Aciona o botão com foco |
| Esc | Loja aberta | Volta um nível |
| Setas, WASD, R, Enter | colocando | Como em movendo (seção 8) |
| Esc, B | colocando, perguntando | Abre ou fecha a pergunta |

Ignore a repetição de tecla em L e em Enter.

| Momento | Foco (com `preventScroll`) |
|---|---|
| Abrir a loja | Item selecionado da lista. Tab leva a Comprar |
| Escolher um produto | O próprio item |
| Comprar | Confirmar compra |
| Cancelar a confirmação | Comprar |
| Fechar sem comprar | Botão Menu |
| Compra confirmada | Painel de canto, para Enter confirmar o lugar |
| Abrir a pergunta | Continuar |
| Continuar | Painel de canto |
| Colocado | Botão do móvel |
| Desistiu | Botão Menu |

- A loja é `role="dialog"`, com `aria-modal="true"` e o título "Loja" como nome. O resto da HUD fica `inert`, menos a região `aria-live`, que deve ficar fora dele.
- O botão Comprar tem `aria-label="Comprar Kit de computador básico por R$ 300"` e `aria-describedby` na linha do motivo. Confirmar compra tem `aria-describedby` na linha do saldo.
- **Ordem do Tab na HUD:** a da seção 38. Em colocando: Girar, Confirmar, Desistir da compra.
- **Menos animação:** sem a preferência, painel e fundo surgem em 120 ms, só com opacidade. Com ela, sem transição. A borda do saldo não pisca em nenhum caso.

## 29. Textos finais

| Lugar | Teclado | Toque |
|---|---|---|
| Segunda dica | Abra o menu e compre um computador na loja | igual |
| Loja | Os das seções 23 a 25 | igual |
| Situação inicial ao colocar | Arraste ou use as setas | Arraste para escolher o lugar |
| Botões ao colocar | Girar, Confirmar, Desistir da compra | igual |
| Pergunta | Desistir da compra? / Você recebe R$ 300 de volta. / Continuar, Desistir | igual |
| `title` | Fechar (Esc), Girar (R), Confirmar (Enter) | sem uso |

Valores vêm sempre dos dados, com `formatarDinheiro`. O devolvido é o que foi pago.

**Só para leitor de tela**

| Momento | Texto |
|---|---|
| Botão X | Fechar a loja |
| Compra bloqueada | O motivo, com ponto final |
| Compra confirmada | Compra feita. Saldo: R$ 700. Escolha o lugar do Kit de computador básico. |
| Colocado | Móvel posicionado. |
| Desistiu | Compra desfeita. Saldo: R$ 1.000. |

Abrir a loja, confirmar e perguntar não têm anúncio extra: o foco já lê o conteúdo. No modo normal, não acrescente "Construção desligada", porque não foi o jogador que a ligou.

**Painel Controles.** A linha da loja está na seção 38.

## 30. Conferir depois de implementar

Nas telas da seção 10 e em 768 × 1024:

1. Nada é cortado nem se sobrepõe em consultando, confirmando, sem saldo, esgotado, colocando e perguntando. Repetir com saldo de R$ 12.345.678,90.
2. Em 568 × 320, estoque e reposição aparecem sem rolar. Em todas, o rodapé está sempre visível.
3. A partida começa sem móvel, com o menu em destaque. A segunda dica vem depois da primeira e some com o primeiro kit colocado.
4. Apertar Enter ou tocar sem parar avança um passo só. Só Confirmar compra desconta, e uma vez: testar com dois toques rápidos em cada botão da sequência, em dois dedos ao mesmo tempo e com Enter segurado. Nenhum toque extra confirma o lugar nem desiste.
5. Tocar duas vezes em Loja, no menu, a deixa aberta. Tocar duas vezes em X a deixa fechada.
6. Sem saldo e esgotado mostram o motivo certo e não descontam. Com os dois ao mesmo tempo, vale esgotado.
7. Com a loja aberta, andar, B, R, C, H, + e −, roda, arraste e pinça não afetam a garagem, e o tempo até a reposição não muda.
8. Uma tecla de andar segurada ao abrir ou fechar só vale depois de solta.
9. Abrir a loja andando, com a HUD de destino, com um móvel selecionado e com Controles aberto: tudo isso fecha e nada volta ao fechar.
10. O kit aparece em lugar válido e visível, com a câmera em qualquer posição e zoom.
11. Ao colocar, Esc, botão direito e B só abrem a pergunta. Continuar mantém posição e rotação.
12. Desistir, pelos dois caminhos, devolve o valor e a unidade exatos. O primeiro kit desfeito traz de volta o destaque do menu.
13. Confirmar ou desistir volta ao modo normal ou à construção, conforme de onde a loja foi aberta.
14. Com vários kits, cada motivo da seção 27 aparece no caso certo.
15. A compra inteira funciona só com o teclado, com foco sempre visível e preso na loja enquanto ela está aberta.

# Menu, calendário e dívida (Etapa 4A)

Nomes em `código` são das regras: `Acontecimento`, `recusaDoPagamento`, `maximoParaPagar`, `lerDinheiro`, `semanaAtual`, `progressoDaSemana`.

## 31. Topo da HUD e menu geral

```
Fechado                            Aberto
+--------------------------------+ +--------------------------------+
| [R$ 1.000] [Semana 1]      (=) | | [R$ 1.000] [Semana 1]      (<) |
|            [===-----]          | |     +--------------------------+
|                                | |     | Loja                     |
|                                | |     |--------------------------|
|                                | |     | Empréstimos e dívidas    |
|                                | |     | Vence na semana 12       |
|                                | |     |--------------------------|
|                                | |     | Controles                |
+--------------------------------+ +-----+--------------------------+
```

| Elemento | Regra |
|---|---|
| Botão | Círculo de 46 × 46 em `top: 12`, `right: 12`. Fechado: três linhas. Aberto: seta curva de voltar para a esquerda e fundo `--destaque`. `aria-label="Menu"` nos dois casos, com `aria-expanded`. `title="Menu (M)"` ou `"Fechar o menu (M)"` |
| Lista | `top: 64`, `right: 12`, 260 de largura, colada sob o botão. Fundo `#211b2d` opaco, cantos de `.painel`, linha divisória entre os itens. Fica acima do resto da HUD. Se não couber na altura, rola |
| Item | Botão na largura toda, 52 de altura ou mais: ícone, nome e, no teclado, a tecla à direita em `--apoio` |

Ícone da seta: `M9 5 4 10l5 5` e `M4 10h10a5.5 5.5 0 0 1 0 11h-2`.

**Itens, nesta ordem:**

| Item | Segunda linha (13/17, `--apoio`) | Tecla |
|---|---|---|
| Loja | nenhuma | L |
| Empréstimos e dívidas | A da tabela abaixo | E |
| Controles | nenhuma | H |

| Situação da dívida | Segunda linha |
|---|---|
| Semanas 1 a 11 | Vence na semana 12 |
| Semana 12 | Alerta: Vence nesta semana |
| Semanas 13 e 14 | Vence na semana 15 |
| Semana 15 | Alerta: Última semana para pagar |
| Quitada | Quitado |

"Alerta" é o triângulo da loja com texto em `#ff9d94`.

**Controles foi para o menu,** e o botão "?" deixa de existir. É uma seção que já funciona, pouco usada, e a saída dela abre espaço para a semana em 320 px. O painel continua em `top: 68`, `right: 12`, e H continua abrindo direto. Sem o botão "?", que também o fechava, ele ganhou um **X** de 46 × 46 no cabeçalho, sempre à vista ao rolar. O nome é "Fechar os controles".

**Comportamento**

- É pequeno: **não para o tempo** nem a caminhada, e não muda o que está selecionado.
- Fecha com o próprio botão, M, Esc, a escolha de um item, qualquer outro botão da HUD ou o direcional. Os dois últimos também fazem a sua ação.
- Um toque na garagem só fecha o menu. O gesto inteiro é consumido, para o personagem não sair andando.
- Andar com WASD ou setas não o fecha.
- Esc fecha uma coisa por vez: menu, depois Controles, depois o que já valia.
- Menu e Controles nunca ficam abertos juntos. Abrir um fecha o outro.
- Na construção, funciona igual. Loja e dívida desfazem a seleção, como na seção 22.
- No estado movendo, inclusive ao colocar uma compra, o botão some e L, E e M não fazem nada. H continua valendo.
- Ao abrir uma janela grande, o menu fecha e não volta.

**Garagem vazia.** O botão fechado e o item Loja ficam com fundo `--destaque` e texto `#241b2e`. A segunda dica passa a "Abra o menu e compre um computador na loja", em até duas linhas no toque: largura máxima de 242 em pé e da tela menos 320 deitado. As condições são as da seção 21.

**Bolinha de aviso.** Círculo de 14 em `#ff9d94`, com borda de 2 em `#211b2d`, no canto superior direito do botão. Aparece com a multa e ao fechar o aviso do vencimento sem resolver (seção 40), e some quando a janela da dívida é aberta. Enquanto existir, o nome do botão é "Menu, aviso sobre a dívida".

## 32. Semana e pausa

Painel de 72 × 46, em `top: 12`, 8 à direita do dinheiro. Não é botão.

| Parte | Regra |
|---|---|
| Rótulo | "Semana", 12/14, `--apoio` |
| Número | `semanaAtual`, 17/17, peso 600 |
| Progresso | Barra de 3 de altura, a 10 das laterais e 5 da base. Trilho `rgb(255 255 255 / 0.14)`, cheio em `--apoio`. Segue `progressoDaSemana`, sem animação |
| Em pausa | O rótulo vira "Em pausa" e o número ganha o ícone de pausa antes dele. A barra para |
| Última semana do prazo (12 ou 15, com dívida) | Triângulo de alerta antes do número. Em pausa, vale o ícone de pausa |

- O painel não muda de tamanho entre os estados. Cabe até três algarismos com ícone.
- "Em pausa" vale para todo motivo de pausa. É visto na construção; nas janelas grandes, fica atrás do fundo escuro.
- **Fora do jogo, o tempo para:** outra aba, outro aplicativo, outra janela ou, no jogo incorporado, o resto da página. Só volta com um clique, um toque ou uma tecla no jogo; receber o foco de volta não basta, porque pode ser só passagem. Ficar sem mexer não para.
- Enquanto isso, o lugar da dica mostra **"Clique no jogo para continuar"** ("Toque" no celular). Não aparece nas janelas grandes nem na construção, que já param o tempo, e espera a caminhada ou o recado que estiver ali acabar.
- O clique, toque ou tecla que volta também vale como ação normal: nada se perde, e o que gasta dinheiro tem confirmação. Ao sair, teclas, direcional e arraste são soltos, e o tempo dos avisos para.
- Ao abrir o jogo, o tempo corre mesmo sem foco. Dentro de outra página, só depois do primeiro toque no jogo é possível perceber que o jogador saiu.
- O nome lido é "Semana 12" ou "Semana 12, em pausa". O progresso não é anunciado.
- O dinheiro mantém as regras da seção 21. Em 320 px, com R$ 12.345.678,90, sobram 34 px até o menu.
- Dinheiro, semana e menu contam como HUD fixa na posição da HUD contextual (seção 4).

**Reposição da loja.** O campo passa a "Na semana 8" e o motivo, a "Esgotado. Mais unidades na semana 8". A reposição acontece no fim das semanas 7, 14, 21...; mostre a semana seguinte a esse fim.

## 33. Avisos

| `Acontecimento` | Tipo | Título | Texto |
|---|---|---|---|
| Começo da partida | Cartão | nenhum | Você conseguiu o único empréstimo que lhe foi oferecido: R$ 1.000. Agora você tem 3 meses para pagar essa dívida. |
| `nova-semana` | Central | nenhum | Semana 2 |
| `ultima-semana` | Janela, ou cartão do automático | Seção 40 | |
| `multa` | Cartão | Multa de R$ 47,50 | O prazo venceu. Agora faltam R$ 997,50, e você tem até o fim da semana 15 para pagar. |
| `quitacao` | Na janela da dívida | Seção 36 | |
| `falencia` | Janela | Seção 37 | |

**Central.** Painel com texto 26/34, peso 600, no centro da largura e a 30% da altura, nunca acima de `top: 66`. Dura 2,5 s e não recebe toques.

**Cartão**

| Parte | Regra |
|---|---|
| Lugar | `top: 66`, centralizado, 420 de largura ou a da tela menos 24 |
| Celular deitado com até 700 de largura | De `left: 158` a `right: 66`, para não cobrir o direcional nem a câmera |
| Conteúdo | Ícone, título 15/20 (peso 600), texto 14/19 e X de 46 × 46. Fundo a 95% |
| Ver a dívida | Nos avisos da dívida, 44 de altura. Abre a janela e encerra o cartão |
| Duração | 12 s visível |
| Toques | Só os botões recebem. O resto do cartão deixa o toque passar para a garagem |

- O tempo do cartão para com o ponteiro sobre ele ou com o foco em um de seus botões, mas só enquanto nenhum outro aviso espera.
- Com até 290 de altura, a dica some enquanto houver cartão, e o cartão, enquanto houver "Clique no jogo para continuar".
- Quando ele some, nada se perde: ficam o triângulo na semana, a bolinha no menu e a segunda linha do item.
- O cartão conta como HUD fixa para a HUD contextual. Se não houver outro lugar, ela fica por cima.
- Nenhum aviso pausa o jogo, rouba o foco ou interrompe a caminhada. Esc não fecha o cartão.

**Fila.** Um aviso por vez, na ordem em que as regras os entregam: primeiro "Semana 13", depois o cartão.

- Com o menu, Controles, a construção ou uma janela grande na tela, os avisos esperam. Um que já estava visível se esconde e volta com o tempo que restava.
- Se esperarem duas semanas novas, mostre só a última. Um cartão da dívida substitui outro mais antigo.
- Abrir a janela da dívida descarta os cartões da dívida que esperam.
- O recado curto (seção 26) fica embaixo e não entra na fila.
- A pergunta do vencimento (seção 40) não espera cartão nenhum: o que estiver à vista sai.
- Falência e nova partida esvaziam a fila.

## 34. Janela "Empréstimos e dívidas"

Abre pelo menu, por E ou por "Ver a dívida". É uma janela grande e segue a loja em tudo: o que termina ao abrir, garagem bloqueada, tempo parado, fundo escuro, `inert`, foco preso e proteção de 400 ms a cada troca de tela (seções 22 e 28).

| Formato (como na seção 23) | Painel |
|---|---|
| Largo | 480 de largura, centralizado |
| Tela baixa | A 8 das bordas, até 720 de largura, centralizado na altura. Conteúdo em duas colunas |
| Estreito | A 8 das bordas, encostado embaixo, até 480 de largura |

A altura é a do conteúdo. Cabeçalho e rodapé ficam fixos e o meio rola.

| De | Ação | Para |
|---|---|---|
| **resumo** | Pagar parte | **valor** |
| resumo | Quitar tudo | **confirmando**, com o restante inteiro |
| valor | Continuar ou Enter, valor aceito | confirmando |
| valor | Continuar ou Enter, valor recusado | valor, com o motivo em destaque |
| valor | Voltar, Esc, botão direito ou toque fora | resumo |
| confirmando | Cancelar, Esc, botão direito ou toque fora | De onde veio, com o valor mantido |
| confirmando | Confirmar | resumo, ou **quitado**. É só aqui que o dinheiro sai |
| resumo, quitado | Esc, botão direito ou toque fora | Fechada |
| qualquer | X ou E | Fechada, sem pagar |

No estado valor, E não fecha: o foco está em um campo de texto.

**Resumo (320 × 568) e confirmação**

```
+--------------------------------+   +--------------------------------+
| Empréstimos e dívidas      [x] |   | Pagar R$ 300?              [x] |
|--------------------------------|   |--------------------------------|
| Falta pagar                    |   | Seu saldo    R$ 1.000 > R$ 700 |
| R$ 1.000                       |   | Falta pagar  R$ 1.000 > R$ 700 |
| [----------------------------] |   |--------------------------------|
| Pago: R$ 0                     |   | [Cancelar]  [    Confirmar   ] |
| Total      R$ 1.000            |   +--------------------------------+
| Prazo      Fim da semana 12    |
|            (faltam 12 semanas) |
| Se vencer  Multa de 5% (R$ 50  |
|            hoje) e mais 3 ...  |
| Seu saldo  R$ 1.000            |
|--------------------------------|
| i Sem computador, você pode    |
|   pagar até R$ 700             |
| [Pagar parte]  [ Quitar tudo ] |
+--------------------------------+
```

| Campo | Conteúdo |
|---|---|
| Falta pagar | 28/36, peso 600 |
| Barra | 8 de altura, cheia em `#7ddba3` na proporção de pago sobre total. Decorativa: o texto "Pago: R$ 300" vem logo abaixo |
| Total | R$ 1.000. Depois da multa: "R$ 1.047,50, com multa de R$ 47,50" |
| Prazo | "Fim da semana 12 (faltam 12 semanas)". A conta inclui a semana atual. Na última: "(é nesta semana)" |
| Se vencer | Antes da multa: "Multa de 5% (R$ 50 hoje) e mais 3 semanas de prazo". Depois: "Falência: a partida termina" |
| Seu saldo | R$ 1.000 |

Em tela baixa, a primeira coluna tem Falta pagar, barra e Pago; a segunda, o resto.

**Linha acima dos botões.** Uma só, a primeira que valer. Informação: ícone "i" e `--apoio`. Alerta: triângulo e `#ff9d94`.

| Situação | Linha | Pagar parte | Quitar tudo |
|---|---|---|---|
| Acabou de pagar | Certo, em `#7ddba3`: "Pagamento de R$ 300 feito" | conforme o saldo | conforme o saldo |
| Pode quitar | nenhuma | fundo claro | primário |
| Sem saldo | Alerta: "Você não tem saldo para pagar" | bloqueado | bloqueado |
| Sem computador, e a reserva não deixa pagar nada | Alerta: "Guarde R$ 300 para comprar o computador" | bloqueado | bloqueado |
| Sem computador, e a reserva só deixa pagar uma parte | Informação: "Sem computador, você pode pagar até R$ 700" | primário | bloqueado |
| Saldo menor que a dívida | Informação: "Para quitar, faltam R$ 370" | primário | bloqueado |

Bloqueado segue a seção 3: acionado, destaca e anuncia a linha. Se ela estiver com "Pagamento feito", passa antes ao motivo.

Na confirmação de Quitar tudo, ou de uma parte igual ao restante, o título é "Quitar a dívida?" e a primeira linha é "Pagamento: R$ 630". A seta entre os valores é lida como "passa a".

## 35. Escolher o valor

```
Celular em pé                        Celular deitado
+--------------------------------+   +------------------------------------------+
| Pagar uma parte            [x] |   | Pagar uma parte                      [x] |
|--------------------------------|   |------------------------------------------|
| Quanto pagar?                  |   | [ R$ 300               ] | [1] [2] [3]   |
| [ R$ 300                     ] |   | i Você pode pagar até    | [4] [5] [6]   |
| i Você pode pagar até R$ 700   |   |   R$ 700                 | [7] [8] [9]   |
| [+ R$ 50] [+ R$ 100] [Máximo]  |   | [+ R$ 50][+ R$ 100][Máx.]| [,] [0] [<]   |
| [   1   ] [   2   ] [   3    ] |   | [Voltar] [  Continuar  ] |               |
| [   4   ] [   5   ] [   6    ] |   +------------------------------------------+
| [   7   ] [   8   ] [   9    ] |
| [   ,   ] [   0   ] [   <    ] |   No computador, sem as teclas de número.
|--------------------------------|   O botão é sempre "Máximo", por extenso.
| [ Voltar ]  [    Continuar   ] |
+--------------------------------+
```

**No toque, o jogo tem as próprias teclas.** O teclado do aparelho cobriria o motivo e o botão Continuar, e em 568 × 320 não sobraria nada. O campo usa `inputmode="none"`: não chama o teclado do aparelho, mas aceita um teclado físico. Toque ou teclado é decidido ao entrar nesta tela e não muda até sair dela.

| Parte | Regra |
|---|---|
| Campo | `input` de texto, 52 de altura (46 em tela baixa), 24 de letra, borda de 2 em `--apoio`, "R$" fixo à esquerda. Começa vazio. Com foco, borda em `--destaque` |
| Teclas | 46 de altura ou mais (48 em tela baixa), vão de 4. Uma vírgula, dois centavos e nove algarismos antes dela; o que passar disso é ignorado |
| Pontos de milhar | As teclas do jogo os colocam sozinhas. Texto digitado em teclado físico não é alterado |
| + R$ 50, + R$ 100 | Somam ao valor do campo, sem passar de `maximoParaPagar`. Campo vazio ou ilegível conta como zero |
| Máximo | Preenche com `maximoParaPagar` |
| Linha de baixo | Duas linhas de altura, sempre reservadas, para os botões não mudarem de lugar |

- A leitura é a de `lerDinheiro`. Antes dela, retire uma vírgula no fim: é quem ainda está digitando os centavos.
- As teclas, as somas e Máximo valem ao **encostar**, e não ao soltar. Assim contam os toques com dois polegares, em que um dedo encosta antes de o outro sair. Não tiram o foco do campo.
- **Toques rápidos nas teclas contam todos.** A proteção contra toque repetido vale para trocas de tela, e não entre teclas, somas ou Máximo. A distância de 30 px da seção 22 também não vale entre eles.
- Apagar tira um algarismo por toque.

| Caso | Linha | Continuar |
|---|---|---|
| Campo vazio | Informação: "Você pode pagar até R$ 700" | bloqueado |
| Valor aceito | A mesma | primário |
| `valor-invalido` | Alerta: "Digite um valor maior que zero" | bloqueado |
| `ambiguo` | Alerta: "Use vírgula para os centavos, como 300,50" | bloqueado |
| `invalido` | Alerta: "Digite só números, como 300 ou 300,50" | bloqueado |
| `acima-do-saldo` | Alerta: "Você só tem R$ 1.000" | bloqueado |
| `acima-do-restante` | Alerta: "Para quitar, bastam R$ 630" | bloqueado |
| `reserva-do-computador` | Alerta: "Guarde R$ 300 para o computador. Pague até R$ 700" | bloqueado |

O valor nunca é corrigido sozinho. Se a regra recusar ao confirmar, volte a valor, ou ao resumo se veio de Quitar tudo, com o motivo. Nada é descontado.

## 36. Dívida quitada

| Momento | Conteúdo |
|---|---|
| Ao quitar | Troféu de 48 em `--destaque`. "Dívida quitada!" (22/28, peso 600). "Você pagou R$ 1.047,50 e terminou na semana 9. Agora tudo o que ganhar é seu." Botão **Continuar jogando**, que fecha |
| Ao abrir de novo | O mesmo troféu. "Nenhuma dívida" e "Você pagou R$ 1.047,50 ao todo." Botão **Fechar** |

O item continua no menu, com "Quitado". Triângulo, bolinha e avisos da dívida não aparecem mais. Um cartão que esperava na fila é descartado.

## 37. Falência

Quando a semana 15 termina com dívida, tudo o que estiver aberto fecha e esta janela aparece na hora. Não há aviso de "Semana 16".

```
+--------------------------------+
| Falência                       |
|--------------------------------|
| O prazo extra acabou com a     |
| dívida em aberto. Sua empresa  |
| fechou as portas.              |
| Semanas jogadas  15            |
| Dívida paga      R$ 400 de ... |
| Faltou pagar     R$ 630        |
| Saldo final      R$ 12,50      |
| Computadores     1             |
|--------------------------------|
| [         Nova partida       ] |
+--------------------------------+
```

- Não tem X. Esc, toque fora, M, L, E e H não fazem nada.
- Em tela baixa, o texto fica à esquerda e os números, à direita.
- **Nova partida** recomeça na hora, sem recarregar e sem confirmação: não há mais nada a perder. Voltam garagem vazia, R$ 1.000, semana 1, câmera e dicas iniciais, e o cartão do empréstimo.
- O foco vai para o título, e não para o botão, para um Enter de reflexo não pular o resumo.

## 38. Teclado, foco e leitor de tela

| Tecla | Onde | Ação |
|---|---|---|
| M | Garagem e construção, menos movendo | Abre ou fecha o menu |
| E | Garagem e construção, menos movendo | Abre a dívida |
| E | Janela da dívida, menos em valor | Fecha |
| Enter | valor | Continuar |
| Esc | Menu, janela da dívida | Fecha o menu; volta um nível na janela |

Ignore a repetição das três. Com a loja aberta, E não faz nada. Com a dívida aberta, L não faz nada.

| Momento | Foco (com `preventScroll`) |
|---|---|
| Abrir o menu pelo botão ou M | Continua no botão, ou vai para ele. Tab entra na lista |
| Fechar o menu sem escolher | Botão Menu, se o foco estava no menu |
| Abrir a dívida, ou voltar ao resumo | Título da janela |
| Entrar em valor | Campo |
| Ir para a confirmação | Confirmar |
| Cancelar a confirmação | Campo, ou Quitar tudo |
| Quitar | Continuar jogando |
| Fechar loja, dívida ou Controles | Botão Menu. Ao fechar a loja no estado movendo, vale a seção 28. Ao fechar Controles, se o jogador já estiver com o foco em outro botão, como Parar, o foco fica lá |
| Clicar em um ponto vazio da janela, ou durante a proteção de 400 ms | Continua onde estava. Sem isso, um clique duplo em Pagar parte tirava o foco do campo |
| Nova partida | Nenhum elemento, com a proteção de 400 ms |
| Fechar o cartão | Nenhum elemento |

- **Ordem do Tab:** Menu, itens do menu, botões do cartão, Construir, câmera, móveis, HUD contextual, painel de canto ou Parar.
- O menu é uma lista de botões comuns, sem `role="menu"`: setas continuam a andar com o personagem.
- As janelas são `role="dialog"`, com `aria-modal="true"` e o título como nome.
- Uma linha escondida que descreve um botão fica vazia: o leitor de tela lê `aria-describedby` mesmo do que não aparece. Vale também para a loja.
- O campo tem o rótulo "Quanto pagar, em reais", também em tela baixa, onde o texto some. `aria-describedby` aponta para a linha de baixo e `aria-invalid` acompanha os alertas. Teclas: "Vírgula" e "Apagar".
- **Menos animação:** sem a preferência, menu, avisos e janelas surgem em 120 ms, só com opacidade. Com ela, sem transição.

**Só para leitor de tela,** na região `aria-live`

| Momento | Texto |
|---|---|
| Avisos | O título e o texto do aviso, quando ele aparece |
| Alerta em valor | O motivo, 600 ms depois da última tecla |
| Somar ou Máximo | R$ 350. |
| Ação bloqueada | O motivo, com ponto final |
| Pagamento | Pagamento de R$ 300 feito. Faltam R$ 700. |
| Quitação | Dívida quitada! |
| X | Fechar empréstimos e dívidas; no cartão, Fechar aviso |

**Painel Controles.** Na primeira seção:

| | Teclado | Toque |
|---|---|---|
| Abrir o menu | M | Botão com três linhas |
| Abrir a loja | L | No menu |
| Ver a dívida | E | No menu |

"Abrir esta lista" continua em H e só aparece no teclado.

## 39. Conferir depois de implementar

Nas telas da seção 10 e em 768 × 1024:

1. Nada é cortado nem se sobrepõe no topo, no menu, nos avisos e em cada estado da janela. Repetir com R$ 12.345.678,90 e com a semana 104 em pausa.
2. Em 320 × 568 e 568 × 320, campo, motivo, teclas e Continuar aparecem juntos, sem rolar, e o teclado do aparelho não abre.
3. O menu abre a loja, a dívida e Controles, e nada mais. Um toque na garagem só o fecha.
4. Com o menu aberto o tempo anda. Na construção, nas janelas e fora do jogo (seção 32) ele para, e a HUD mostra "Em pausa".
5. A semana vira sem soltar teclas, direcional, arraste de câmera nem caminhada.
6. Semana e cartão aparecem em sequência. Um aviso adiado pelo menu ou por uma janela volta depois.
7. O cartão não recebe toques fora dos botões e não cobre direcional nem câmera.
8. Cada recusa da seção 35 mostra o texto certo e não desconta. Testar 0, "300.50", "1,234", "abc", vazio e "300,".
9. Tocar rápido em "1", "0", "0" resulta em 100. Tocar duas vezes em Continuar não confirma; duas vezes em Confirmar paga uma vez só. Repetir com Enter.
10. Sem computador, o máximo deixa exatamente R$ 300. Com computador, a reserva some.
11. Pagar tudo por uma parte igual ao restante leva à tela de dívida quitada.
12. A multa muda total, prazo, "Se vencer", segunda linha do menu e aviso, uma vez só.
13. Quitar na semana 15 evita a falência. Sem quitar, a falência fecha tudo e Nova partida volta ao começo, inclusive aviso e dicas.
14. Tudo funciona só com o teclado, com foco visível e preso nas janelas.

## 40. Vencimento da dívida

Janela grande que aparece sozinha, com o tempo parado. Usa o quadro da janela da dívida (seção 34). "Pode quitar" quer dizer que `recusaDoPagamento` aceita o restante inteiro, o que já conta a reserva do kit.

### Quando aparece

| Momento | Situação | O que aparece |
|---|---|---|
| Começo da semana 12 ou 15 | Pode quitar, automático desligado | **pergunta** |
| | Não pode quitar | **consequência**, direto: não há o que perguntar |
| | Pode quitar, automático ligado | Só o cartão "Pagamento automático ligado" |
| Fim da semana 12 | Automático ligado e pode quitar | O jogo paga. **quitado** (seção 36), com o texto do automático. Não há multa |
| | Outros casos | Multa, com o cartão da seção 33 |
| Fim da semana 15 | Automático ligado e pode quitar | O jogo paga. **quitado**, como acima |
| | Automático desligado e pode quitar | **última chance** |
| | Não pode quitar | Falência (seção 37) |

O automático paga **tudo ou nada**. Se faltar saldo, não desconta uma parte, vale a regra normal e ele continua ligado para o próximo vencimento.

### Telas

```
pergunta                             consequência
+--------------------------------+   +--------------------------------+
| Pagar a dívida agora?      [x] |   | Se você não pagar          [x] |
|--------------------------------|   |--------------------------------|
| Esta é a última semana do      |   | No fim da semana 12, entra uma |
| prazo.                         |   | multa de 5%, hoje de R$ 47,50. |
| Falta pagar  R$ 950            |   | Você ganha mais 3 semanas para |
| Seu saldo    R$ 1.200 > R$ 250 |   | pagar.                         |
|--------------------------------|   |--------------------------------|
| [Agora não]  [  Pagar agora  ] |   | i Para quitar, faltam R$ 370   |
+--------------------------------+   | [ Pagamento automático       ] |
                                     | [ O jogo quita no fim da ... ] |
                                     | [ Ir pagar                   ] |
                                     | [ Você escolhe quanto ...    ] |
                                     +--------------------------------+

última chance                        encerrando
+--------------------------------+   +--------------------------------+
| Última chance de pagar         |   | Encerrar a partida?            |
|--------------------------------|   |--------------------------------|
| A semana 15 terminou. Sem      |   | Você tem dinheiro para quitar  |
| pagar agora, a empresa vai à   |   | a dívida. Se não pagar, a      |
| falência e a partida termina.  |   | partida termina agora e não    |
| Falta pagar  R$ 630            |   | pode ser continuada.           |
| Seu saldo    R$ 800 > R$ 170   |   |--------------------------------|
|--------------------------------|   | [  Voltar  ][Encerrar partida] |
| [Não pagar]  [  Pagar agora  ] |   +--------------------------------+
+--------------------------------+
```

| Tela | Texto | Botões |
|---|---|---|
| pergunta, semana 12 | Esta é a última semana do prazo. | **Agora não**, **Pagar agora** (primário) |
| pergunta, semana 15 | Esta é a última semana para pagar. | iguais |
| consequência, semana 12 | No fim da semana 12, entra uma multa de 5%, hoje de R$ 47,50. Você ganha mais 3 semanas para pagar. | Os dois da tabela abaixo |
| consequência, semana 15 | No fim da semana 15, a empresa vai à falência e a partida termina. | iguais |
| última chance | Como no desenho | **Não pagar**, **Pagar agora** (primário). Sem X |
| encerrando | Como no desenho | **Voltar** (primário, à esquerda), **Encerrar partida**. Sem X |

Em encerrando, Encerrar partida nunca fica onde estava Não pagar: quem toca duas vezes sem querer não perde a partida. No formato estreito, Voltar fica exatamente nesse lugar. No largo e em tela baixa a janela é centralizada e mais baixa, então Voltar fica na mesma coluna, até 32 px acima, e o segundo toque cai nele ou em um ponto vazio. Em tela baixa, os quatro botões têm 150 de largura, para as colunas coincidirem.

**Botões da consequência.** Largura toda, 60 de altura ou mais, nome em 15/20 e explicação em 13/17, alinhados à esquerda. Em tela baixa, lado a lado, em duas colunas iguais.

| Botão | Explicação | Ação |
|---|---|---|
| **Pagamento automático** (primário) | O jogo quita no fim da semana 12, se houver saldo | Liga o automático e fecha. Recado (seção 26): "Pagamento automático ligado." |
| **Manter automático**, se já estiver ligado | A mesma | Fecha |
| **Ir pagar** | Você escolhe quanto pagar agora | Abre o resumo da seção 34 |

"Pagar sozinho" não aparece na tela, porque pode ser lido como "eu pago". A explicação sempre começa por "O jogo quita".

**Linha acima dos botões da consequência.** A primeira que valer. Vindo da pergunta, não há linha.

| Situação | Linha | Ir pagar |
|---|---|---|
| Sem saldo nenhum | Alerta: "Você não tem saldo para pagar" | bloqueado |
| A reserva do kit não deixa pagar nada | Alerta: "Guarde R$ 300 para comprar o computador" | bloqueado |
| A reserva só deixa pagar uma parte | Informação: "Sem computador, você pode pagar até R$ 700" | liberado |
| Automático ligado e saldo menor que a dívida | Informação: "Pagamento automático ligado, mas faltam R$ 370" | liberado |
| Saldo menor que a dívida | Informação: "Para quitar, faltam R$ 370" | liberado |

O automático é oferecido mesmo sem saldo: ainda dá para ganhar o dinheiro durante a semana.

### Transições

| De | Ação | Para |
|---|---|---|
| pergunta | Pagar agora | **confirmando** (seção 34), com o restante inteiro |
| pergunta | Agora não, X ou Esc | consequência |
| consequência | Pagamento automático ou Manter automático | Fechada |
| consequência | Ir pagar | resumo da dívida |
| consequência | X ou Esc | Fechada, sem mudar o automático |
| confirmando | Confirmar | quitado |
| confirmando | Cancelar, Esc, botão direito ou toque fora | pergunta ou última chance, de onde veio |
| confirmando, vindo da pergunta | X | Fechada, sem pagar |
| última chance | Pagar agora | confirmando, **sem X** |
| última chance | Não pagar | encerrando |
| última chance | Esc | Nada muda |
| encerrando | Voltar ou Esc | última chance |
| encerrando | Encerrar partida | Falência |

- **Toque fora e botão direito não fazem nada** nas quatro telas novas: a janela surgiu sem o jogador pedir, e um toque que já vinha não pode responder por ele. L, E, M e H também não.
- **Fechar o X da pergunta leva à consequência,** para ninguém dispensar o aviso sem saber o que acontece. Dali, um segundo X fecha de vez.
- **Ir pagar e sair sem pagar** só fecha a janela da dívida e volta ao jogo. Nada é cobrado, o automático fica como estava e a pergunta não se repete na mesma semana. Restam o triângulo na semana, o item do menu e a chave do automático.
- **Fechar a consequência, ou o X da confirmação que veio da pergunta,** deixa também a bolinha no menu (seção 31). Ligar ou manter o automático, Ir pagar e quitar não a mostram.

### Chave na janela da dívida

No resumo, logo abaixo de "Pago", enquanto houver dívida:

| Parte | Regra |
|---|---|
| Botão | Largura toda, 44 de altura, `role="switch"` e `aria-checked`. Liga e desliga na hora, sem confirmação |
| Nome | Pagamento automático (14/18) |
| Segunda linha | "Quita no fim da semana 12" ou "15", 13/17, `--apoio`. Em tela baixa, some da vista e continua no nome lido |
| Chave | 44 × 26. Desligada: só contorno, bolinha à esquerda. Ligada: fundo `--destaque`, bolinha `#241b2e` à direita |

Com ela, o resumo mede 493 de altura em 320 × 568 e 279 em 568 × 320, sem rolar. Em tela baixa, a chave fica colada a "Pago", sem margem extra. Ao mudar, o leitor de tela lê só o novo estado.

### Textos que mudam nas seções 33, 36 e 37

Os cartões `aviso-multa` e `aviso-falencia` deixam de existir. Entram ou mudam:

| Lugar | Título | Texto |
|---|---|---|
| Cartão, automático ligado e com saldo | Pagamento automático ligado | No fim da semana 12, o jogo vai pagar R$ 950 e quitar a dívida. |
| Cartão, uma compra tirou o saldo do automático | Pagamento automático sem saldo | Faltam R$ 50 para o jogo quitar a dívida no fim da semana 12. |
| Cartão da multa, faltou saldo ao automático | Multa de R$ 47,50 | Faltaram R$ 370 para o pagamento automático. Pague R$ 997,50 até o fim da semana 15. |
| Cartão da multa, automático barrado pela reserva | Multa de R$ 50 | O automático não pagou, para guardar R$ 300 do computador. Pague R$ 1.050 até o fim da semana 15. |
| quitado, pelo automático | Dívida quitada! | O pagamento automático descontou R$ 950 no fim da semana 12. Agora tudo o que ganhar é seu. |
| Falência, faltou saldo ao automático | Falência | Faltou saldo para o pagamento automático. O prazo acabou e sua empresa fechou as portas. |
| Falência, depois de Encerrar partida | Falência | A dívida não foi paga. Sua empresa fechou as portas. |

**Na semana 15, a reserva não vale para quem tem a dívida inteira.** O automático, Quitar tudo e a última chance aceitam, para ninguém falir tendo o dinheiro. Antes disso, e para pagar só uma parte, ela continua.

Se for a reserva que barrar o automático no fim da semana 15, a falência usa o texto normal da seção 37. Quem quita na última chance lê "terminou na semana 15".

Medido nas telas da seção 39: o cartão mais alto, o da reserva, tem 195 de altura em 320 × 568 e 176 em 568 × 320. O texto do automático em "Dívida quitada!" deixa a janela com 320 e 286, e o mais longo da falência, com 370 e 287. Nada é cortado nem rola.

O cartão do automático acompanha o saldo enquanto está à vista. Se uma compra na última semana tirar o saldo que ele usaria, o cartão "sem saldo" aparece mesmo que o primeiro já tenha sido fechado, com triângulo de alerta. Espera o móvel ser colocado e não aparece se a janela do vencimento ainda vai abrir.

A bolinha do menu aparece também com o cartão da multa, mas não com os do automático.

### Fila e interrupções

- **Começo da semana 12 ou 15:** primeiro o aviso central "Semana 12", depois a janela. Ela espera o menu, Controles, a construção, a colocação de uma compra ou outra janela terminarem. Ao abrir, encerra a caminhada, a HUD de destino e a seleção, como na seção 22.
- Decida o que mostrar **na hora de abrir**, e não quando a semana virou: o saldo pode ter mudado durante a espera.
- Se o jogador abrir a janela da dívida durante a espera, a pergunta é descartada: ele já está onde pode pagar e ligar o automático. Quitar ou a semana terminar também a descarta.
- **Fim da semana 15 e pagamento pelo automático:** não esperam. Fecham menu e Controles e abrem na hora. Construção e janelas já param o tempo, então a semana não termina durante elas.
- Na última chance, a HUD continua em "Semana 15", em pausa. Só depois de quitar começa a semana 16, com seu aviso central. Trocar de aba ou recomeçar a cena não escapa da decisão: ela volta a aparecer.
- Depois de o automático quitar, o aviso da semana nova vem ao fechar a janela.

### Foco, toque repetido e leitor de tela

| Momento | Foco |
|---|---|
| Qualquer das quatro telas abre | Título, para um Enter de reflexo não responder |
| Cancelar a confirmação | Pagar agora |
| Ir pagar | Título do resumo |
| Fechar pergunta ou consequência | Nenhum elemento: não foi pelo menu que a janela abriu |

- A proteção de 400 ms vale a cada troca de tela, como na seção 22.
- O pagamento e Encerrar partida só são aceitos uma vez. Depois do primeiro, a tela já é outra.
- Cada tela é `role="dialog"`, com o título como nome e o texto em `aria-describedby`. Sem anúncio extra, a não ser "Pagamento automático ligado." e "Dívida quitada!".
- O nome lido dos botões da consequência inclui a explicação.

### Conferir depois de implementar

1. Em 320 × 568, 568 × 320 e nas outras telas da seção 39, nada é cortado nem rola, inclusive com saldo de R$ 12.345.678,90 e dívida de R$ 1.234.567,89.
2. Com saldo, a pergunta aparece no começo das semanas 12 e 15, uma vez em cada. Sem saldo, aparece direto a consequência.
3. X, Esc e Agora não levam à consequência. Nenhum caminho paga sem passar por Confirmar.
4. Automático com saldo quita no fim da semana 12, sem multa. Sem saldo, não desconta nada, a multa entra, o cartão diz que faltou e ele continua ligado.
5. Automático ligado com saldo no começo da semana mostra só o cartão. Gastar o dinheiro depois leva ao caso sem saldo.
6. Sem computador, o automático nunca deixa menos de R$ 300.
7. No fim da semana 15, com saldo e sem automático, a última chance aparece; pagar evita a falência e a semana 16 começa. Só Encerrar partida leva à falência.
8. Na última chance, Esc, toque fora, E, L e M não fecham nada. Tocar sem parar em Não pagar não encerra a partida.
9. Ir pagar, pagar uma parte e sair volta ao jogo, com a multa recalculada e sem nova pergunta.
10. A chave liga e desliga pelo resumo, com toque, Enter e Espaço, e o estado não depende só da cor.
11. A virada da semana com menu aberto, caminhando, na construção e durante a colocação de uma compra segue a fila.
12. Segurar Enter ou uma tecla de andar quando a janela surge não responde nada, e a tecla só volta a valer depois de solta.

# Carro na garagem

## 41. HUD do carro

Tocar no carro, ou Tab até ele e Enter, abre a HUD contextual (seção 13), com o carro contornado. O nome lido é "Carro antigo".

| Botão | Situação |
|---|---|
| **Vender carro** (ícone de carro) | Abre a confirmação. Sem destaque: não é o que se espera que todos façam |
| **Sair** (ícone X) | Só fecha a HUD |

**"Sair" é o mesmo texto nas HUDs do carro, do computador e do chão.** O "Sair" da construção não confunde: fica no painel de canto e só existe naquele modo, em que essas três HUDs não aparecem. Lá, a HUD do móvel selecionado continua com "Fechar", para não haver dois "Sair" na mesma tela.

- **Distância:** vender não exige ir até o carro, como comprar não exige ir à loja. O personagem não anda.
- **Abre e fecha** como a HUD de destino: tocar no carro durante a caminhada para o personagem; Esc, botão direito, toque em outro lugar, WASD e direcional a fecham. Toque duplo no carro vale por um.
- A HUD não para o tempo. A confirmação é janela grande e para.
- **Na construção,** o carro não é escolhido nem movido. O lugar dele aparece como ocupado, com "O carro ocupa este lugar".

**Confirmação** (quadro da seção 34, foco no título)

```
+--------------------------------+
| Vender o carro?            [x] |
|--------------------------------|
| A venda não tem volta, e o     |
| carro não pode ser comprado de |
| novo. O lugar dele fica livre  |
| para móveis.                   |
| Você recebe  R$ 450            |
| Seu saldo    R$ 700 > R$ 1.150 |
|--------------------------------|
| [Ficar com o carro]  [ Vender ]|
+--------------------------------+
```

O preço, R$ 450, está em um lugar só: `PRECO_DO_CARRO`, em `src/regras/carro.ts`. O automático da dívida e a falência não contam o carro como dinheiro: quem quiser usá-lo precisa vendê-lo antes.

| Ação | Resultado |
|---|---|
| Ficar com o carro, X, Esc, botão direito ou toque fora | Fecha. Nada muda. Foco no botão do carro |
| Vender | O dinheiro entra uma vez só, o carro some, o lugar fica livre na hora para andar e construir. Recado (seção 26): "Carro vendido por R$ 450.". O painel do dinheiro ganha a borda de 1 s. Foco em nenhum elemento |

- Proteção de 400 ms ao abrir e ao fechar a janela (seção 22).
- Com o carro vendido, não sobra alvo, botão no Tab nem opção de menu.
- O leitor de tela ouve "Carro vendido. Saldo: R$ 1.150.".

**Conferir:** vender com dois toques rápidos, com Enter segurado e durante a caminhada; tocar no lugar vazio logo depois da venda (vira destino no chão); HUD sem cobrir o direcional em 568 × 320; colocar um móvel onde o carro estava; nova partida traz o carro de volta.

# Trabalhos rápidos (Etapa 4B)

Os valores vêm de `BALANCEAMENTO.md`. "Tempo", "falta" e "prazo" são sempre tempo de jogo a 1x.

## 42. Partes, na ordem de implementar

Cada parte é jogável e não mostra nada que ainda não funcione.

| Parte | O que entra | O que ainda não aparece |
|---|---|---|
| **1. Trabalhar** | HUD do computador, lista, detalhe, aceitar, trabalhar, levantar, continuar, entrega e prazo vencido com a conta. Só trabalhos fáceis | Velocidade, pontos, estrelas, dificuldade além de "Fácil", desistir |
| **2. Acelerar** | Botão de tempo 1x, 2x e 3x | |
| **3. Crescer** | Reputação, habilidades, a janela delas, todas as faixas e "Difícil para você" | |
| **4. Desistir** | Desistir, multa, multa pendente e os avisos que restam (seção 49) | |

Nas partes 1 a 3, quem aceitou pode terminar ou deixar o prazo vencer: ninguém fica preso. As linhas de pontos entram na parte 3, e a linha "Desistir" do detalhe, na 4.

## 43. HUD do computador

Tocar no computador não faz o personagem andar. Abre a HUD contextual com os botões **em coluna**, 46 de altura cada um, alinhados à esquerda.

| Situação | Botões, de cima para baixo |
|---|---|
| Sem trabalho aceito | **Trabalhos rápidos** (primário), **Criar jogo** (apagado), **Sair** |
| Trabalho aceito, personagem longe ou em pé | **Continuar trabalho** (primário), **Trabalhos rápidos**, **Criar jogo** (apagado), **Sair** |
| Trabalhando | **Trabalhos rápidos** (primário), **Criar jogo** (apagado), **Sair** |

Em coluna porque três botões lado a lado não cabem em 320 px. O fundo é quase opaco: em 320 × 568 e 568 × 320, conforme o lugar do computador, não sobra espaço livre para ela, que então fica por cima dele.

- **"Andar até" sai do computador.** No chão, nada muda. Quem quiser só ir até lá toca no chão.
- **Criar jogo aparece apagado até a Etapa 4C,** com "Em breve" ao lado do nome. Tocar nele não faz nada, e a HUD continua aberta. O Tab chega até ele, e o leitor de tela diz "Criar jogo, Em breve, indisponível" (`aria-disabled`).
- **Trabalhos rápidos** abre a janela na hora, de qualquer lugar da garagem. O personagem só vai ao computador para trabalhar.
- **Aceitar ou Continuar trabalho** leva o personagem ao computador tocado. É a caminhada da seção 14, com contorno e Parar, e ao chegar ele se senta e começa. Se for interrompida, ele fica em pé e o trabalho, em pausa.
- **Sem caminho:** o trabalho continua aceito. Vale o aviso "Não há caminho até aqui" da seção 13.
- Com mais de um computador, o trabalho é do jogador, não da máquina: pode continuar em qualquer uma. Se não houver caminho até a tocada, ou se a lista foi aberta por um aviso, ele vai à mais próxima que alcança. O progresso fica sobre a última usada.
- **Dica:** depois do primeiro computador colocado e até o primeiro trabalho aceito, o lugar da dica mostra "Clique no computador para trabalhar" ("Toque", no celular), com as condições da seção 21.

## 44. Lista de trabalhos

Janela grande, com o quadro da seção 34. Título "Trabalhos rápidos".

```
+--------------------------------+
| Trabalhos rápidos          [x] |
|--------------------------------|
| * * o o o  53 pontos           |
| +----------------------------+ |
| | Script básico de    R$ 100 | |
| | corrida                    | |
| | Programação · Fácil        | |
| | 10 min 30 s · prazo de 4 … | |
| +----------------------------+ |
| | IA do goblin         R$ 96 | |
| | Programação · Médio        | |
| | 12 min 45 s · prazo de 3 … | |
| | ! Difícil para você        | |
| +----------------------------+ |
+--------------------------------+
```

| Parte | Regra |
|---|---|
| Reputação (parte 3) | Cinco estrelas de 18, cheias em `#f6c453` ou só com contorno em `--apoio`, e "53 pontos". Lida como "2 de 5 estrelas, 53 pontos" |
| Multa pendente (parte 4) | "Multa pendente: R$ 18. Metade de cada pagamento vai para ela." Só se houver |
| Trabalho atual | Primeiro item, com borda `--destaque`: nome, 45%, barra e "Trabalho atual · faltam 3 min 18 s · prazo: 2 semanas" |
| Ofertas | Botão por trabalho, 76 de altura ou mais: nome (600), pagamento à direita, "habilidade · dificuldade" e "tempo · prazo de N semanas" em 13/18. O nome quebra em duas linhas; nunca é cortado |
| Tela baixa | Duas colunas; reputação, multa e trabalho atual na largura toda |

- Pagamento e tempo **já contam o nível do jogador**. É o que ele vai receber e gastar.
- **Linha de alerta,** uma só: "Não dá tempo de terminar", se o tempo for maior que o prazo; senão, "Difícil para você". Nenhuma impede de aceitar. Entra na parte 3: os trabalhos de agora sempre cabem no prazo.
- A ordem é a de chegada, com os novos no fim, para nada trocar de lugar.
- O meio rola, com o esmaecido da seção 23. Não há filtros: são no máximo 6.
- **A lista não muda com a janela aberta,** porque o tempo para. Nenhum trabalho some na frente do jogador nem entre ver e aceitar. Fechar e abrir em seguida mostra a mesma lista.

**Vazia:** "Nenhum trabalho agora." e "Novos pedidos chegam com o tempo.", com o botão **Fechar**. Não mostre quando virá o próximo.

## 45. Detalhe e aceite

```
+--------------------------------+
| IA do goblin               [x] |
|--------------------------------|
| O goblin deve perseguir e      |
| atacar.                        |
| ! Difícil para você: demora    |
|   50% a mais e paga 20% a      |
|   menos.                       |
| Paga         R$ 96 (de R$ 120) |
| Tempo        12 min 45 s       |
| Prazo        3 semanas (15 min)|
| Sai da lista em 8 min          |
| Habilidade   Programação 1     |
|              (pede 3)          |
| Dificuldade  Médio             |
| No prazo     +5 pontos         |
| Desistir     multa desde R$ 12 |
|--------------------------------|
| [Voltar]   [ Aceitar trabalho ]|
+--------------------------------+
```

- O prazo vai também em minutos, para ser comparado com o tempo. Ele começa a contar ao aceitar.
- "(de R$ 120)" e "(pede 3)" só aparecem quando há diferença. Com nível suficiente: "Programação 1".
- "Multa desde" é a do início do trabalho, já com o mínimo de R$ 5.
- **Alerta de prazo,** no lugar do outro: "Não dá tempo de terminar: são 26 min de trabalho e 20 min de prazo." Se também for difícil, as diferenças entre parênteses já mostram isso.
- Em tela baixa, os dados ficam em duas colunas: Paga a Sai da lista; Habilidade a Desistir.

| Ação | Resultado |
|---|---|
| **Aceitar trabalho** | Fecha a janela e o personagem vai ao computador. Só o leitor de tela ouve "Trabalho aceito.": Parar ocupa o lugar do recado |
| Aceitar com outro em andamento | Bloqueado (seção 3). Linha acima dos botões: "Termine o trabalho atual antes". Na parte 4: "Termine ou desista do trabalho atual antes" |
| Voltar, Esc, botão direito ou toque fora | Lista, na mesma rolagem |
| X | Fecha a janela |

Não há segunda confirmação: o detalhe já mostra pagamento, prazo e multa, e aceitar não custa nada na hora.

## 46. Trabalhando

O personagem fica sentado. O que muda na HUD:

| Elemento | Trabalhando |
|---|---|
| Direcional, dica e botão Parar | Somem |
| **Painel de trabalho** | No lugar do painel de canto da construção: `left: 12`, `bottom: 12`, 240 × 128. Em tela baixa, 126 de largura e até 180 de altura, sem cobrir o piso |
| **Progresso no computador** | Painel de 112 × 30, centralizado 4 px acima do desenho do computador: barra em `--destaque` e "45%". Não recebe toques |
| Semana, dinheiro, menu, Construir e câmera | Não mudam |

```
Em pé                          Deitado
+--------------------------+   +--------------+
| Mecânica simples de luta |   | Mecânica s...|
| Falta: 3 min 18 s        |   | Falta: 3 min |
| Prazo: 2 semanas         |   | Prazo: 2 sem.|
| [ Tempo 3x ] [ Levantar ]|   | [ Tempo 3x ] |
+--------------------------+   | [ Levantar ] |
                               +--------------+
```

No painel deitado, o nome termina em reticências e as outras linhas podem quebrar, por extenso. O nome completo está na lista.

- **Prazo:** em semanas inteiras, para cima. Com menos de uma semana, em minutos: "Prazo: 4 min 10 s". Se já não der tempo, a linha ganha o alerta: "Não vai dar tempo".
- **Progresso no computador:** acompanha a câmera, encosta a 12 das bordas laterais e some se o computador sair da tela. A HUD contextual trata computador e progresso como um só alvo.
- **Em pé, com trabalho aceito,** o progresso continua lá, com o ícone de pausa. Sem trabalho, some.

**Botão de tempo (parte 2).** Um só botão, que passa de 1x para 2x, 3x e volta a 1x. Em 2x e 3x fica com fundo `--destaque`. Três botões lado a lado não cabem em tela baixa com alvo de 44.

- A proteção contra toque repetido não vale para ele: como nas teclas de número, cada toque conta.
- Volta a 1x quando o trabalho termina, o prazo vence ou o personagem se levanta. Abrir uma janela para o tempo e mantém a velocidade para a volta.
- Os avisos duram o mesmo em tempo real, em qualquer velocidade.

**Levantar**

| Como | Resultado |
|---|---|
| Botão Levantar ou Esc | Fica em pé ao lado da cadeira. Trabalho em pausa |
| WASD, setas | Levanta e já anda |
| Andar até, ou toque duplo no chão | Levanta e vai |
| Construir ou B | Levanta. Ao sair da construção, não volta sozinho |
| Loja, dívida, trabalhos, habilidades, venda do carro | **Não levanta.** O tempo para, e ele continua ao fechar |
| Trabalho entregue ou vencido | Levanta sozinho |

Levantar nunca perde progresso, mas o prazo continua correndo. Por isso Esc e as teclas não pedem confirmação. Tocar no chão só abre a HUD de destino; ele continua trabalhando até o jogador escolher Andar até.

## 47. Trabalho atual e desistir

Tocar no trabalho atual, na lista, abre:

| Campo | Exemplo |
|---|---|
| Descrição e barra | Um soco, um chute e uma defesa. |
| Pronto | 45% |
| Falta | 3 min 18 s |
| Prazo | 2 semanas (9 min 40 s) |
| Paga | R$ 60 no prazo |
| Se vencer | só a parte pronta, com desconto |
| No prazo | +3 pontos |

Botões: **Desistir** (parte 4; até lá, **Voltar**) e **Continuar** (primário). Continuar fecha a janela e o personagem vai trabalhar; se já estiver sentado, só fecha.

**Desistir do trabalho?** Nada é cobrado antes de confirmar.

| Parte | Texto |
|---|---|
| Abertura | "O trabalho está no começo.", "...no meio." ou "...perto do fim.", seguido de "Você não recebe nada pela parte pronta." |
| Se a fase vier do prazo, e não da parte pronta | "Grande parte do prazo já passou." no lugar da primeira frase |
| Multa | R$ 32 (20% de R$ 160). No mínimo: "R$ 5 (valor mínimo)" |
| Seu saldo | R$ 12 → R$ 0 |
| Reputação | 43 → 37 pontos |
| Alerta, se mudar de estrela | Você perde 1 estrela |
| Se faltar dinheiro | Faltam R$ 20 da multa. Metade de cada pagamento vai para ela até quitar. |
| Botões | **Voltar** (primário, à esquerda) e **Desistir** |

Voltar fica onde estava Desistir, para um toque duplo não confirmar. Esc, botão direito e toque fora também voltam. Ao confirmar, a janela mostra a lista, com a linha "Você desistiu. Multa de R$ 32." em alerta acima das ofertas, até fechar.

**Multa pendente** aparece em três lugares: na lista, na conta de cada pagamento e na janela da seção 48. Não entra na dívida do empréstimo nem muda o prazo dela.

## 48. Reputação e habilidades

Nova seção no menu geral, entre Empréstimos e dívidas e Controles (parte 3).

| Parte | Regra |
|---|---|
| Item do menu | "Reputação e habilidades". Segunda linha: "2 estrelas · 53 pontos". Tecla P |
| Reputação | Estrelas e "53 pontos". Abaixo: "Faltam 7 pontos para a próxima estrela. Mais estrelas trazem trabalhos maiores." Com 5 estrelas: "Reputação máxima." |
| Habilidades | Uma linha para Programação, Arte e Design: nome, barra até o próximo nível e "Nível 2". No nível 6, barra cheia e "Nível 6 (máximo)" |
| Explicação | "As habilidades sobem com o tempo de trabalho em cada uma." |
| Multa pendente | Como na lista, se houver |
| Último trabalho | "Mecânica simples de luta: R$ 45, −3 pontos." Toque abre a conta, se o prazo venceu |

É janela grande e para o tempo. O jogador vê a mesma reputação no alto da lista, e o nível que importa, no detalhe de cada trabalho.

## 49. Avisos

Cartões da seção 33, na mesma fila. Um resultado de trabalho ocupa **um cartão só**: estrela e nível entram como frases nele.

| Momento | Título | Texto | Botão |
|---|---|---|---|
| Entrega | Trabalho entregue: R$ 60 | Mecânica simples de luta. Reputação: +3 pontos. | Ver trabalhos |
| Prazo vencido | O prazo acabou: R$ 45 | Mecânica simples de luta estava 80% pronto. Reputação: −3 pontos. | Ver a conta |
| Prazo vencido, com 20% ou menos | O prazo acabou sem pagamento | Mecânica simples de luta estava 15% pronto. Reputação: −6 pontos. | Ver a conta |
| Folga acabando | Volte ao trabalho | Faltam 4 min de trabalho e 5 min de prazo. | Ver trabalho |
| Sem folga | Não dá mais tempo | Mecânica simples de luta não fica pronto no prazo. Você recebe pela parte pronta. | Ver trabalho |
| Oferta na lista vazia | Trabalho novo | Chegou um pedido: Desenhar ícones, R$ 20. | Ver trabalhos |

**Frases que se somam** à entrega e ao prazo vencido, nesta ordem:

- "R$ 18 foram para a multa pendente." e, se sobrar, "Ainda faltam R$ 2." O valor do título é o que entrou no saldo.
- "Você ganhou uma estrela: agora são 3." ou "Você perdeu uma estrela: agora são 2."
- "Programação subiu para o nível 2." O nível pode subir no meio do trabalho, mas só vale para os próximos; o aviso espera o resultado.

**Regras**

- **Folga** é o prazo menos o trabalho que falta. "Volte ao trabalho" sai uma vez por trabalho, quando a folga chega a 1 minuto de jogo e o personagem não está trabalhando. "Não dá mais tempo" sai uma vez, quando ela acaba. Quem aceitou sabendo que não daria não recebe nenhum dos dois.
- "Trabalho novo" só sai se a lista estava vazia e não há trabalho aceito. Nos outros casos, chega em silêncio.
- Prazo vencido, "Volte ao trabalho" e "Não dá mais tempo" usam o triângulo de alerta. Perder estrela, também.
- Um aviso de trabalho novo substitui outro do mesmo tipo que ainda espera. O resultado descarta "Volte ao trabalho" e "Não dá mais tempo".
- Abrir a lista descarta "Trabalho novo". Desistir descarta os avisos daquele trabalho.
- O painel do dinheiro ganha a borda de 1 s quando entra um pagamento.
- A pergunta do vencimento adia o resultado de um trabalho, mas não o descarta: o cartão vem depois dela.
- Entrega no último instante da semana: o pagamento entra e o cartão vem antes de "Semana 13".

**Conta do trabalho** (Ver a conta), janela grande:

| Linha | Exemplo |
|---|---|
| Texto | Mecânica simples de luta: 80% pronto quando o prazo acabou. |
| Valor combinado | R$ 60 |
| Parte que faltou (20%) | − R$ 12 |
| Desconto por atraso | − R$ 3 |
| Multa pendente, se houver | − R$ 18 |
| **Você recebeu** | R$ 27 |
| Reputação | −3 pontos |

Botões: **Ver trabalhos** e **Fechar** (primário). "Valor combinado" já conta o nível. O desconto por atraso é o que falta para a conta fechar em centavos, e nunca deixa o total abaixo de zero.

## 50. Teclado, foco e leitor de tela

| Tecla | Onde | Ação |
|---|---|---|
| Tab, Enter | Garagem | Chega ao computador e ao carro e abre a HUD deles |
| P | Onde L e E funcionam | Abre e fecha Reputação e habilidades |
| 1, 2, 3 | Trabalhando | Velocidade direta |
| Esc | Trabalhando | Fecha menu, Controles ou HUD contextual; sem nenhum, levanta |

| Momento | Foco (com `preventScroll`) |
|---|---|
| Abrir a lista | Título. Ao voltar do detalhe, o mesmo item |
| Abrir detalhe, trabalho atual, desistir ou conta | Título |
| Aceitar ou Continuar | Parar, durante a caminhada; Levantar, ao sentar |
| Levantar | Botão do computador; nenhum, se foi por WASD ou pelo chão |
| Trabalho terminou | Nenhum elemento, se estava em Levantar ou no tempo. Senão, não mexa |
| Fechar a lista | Botão do computador. Se veio de um cartão, nenhum elemento |

- Ordem do Tab ao trabalhar: a da seção 38, com Tempo e Levantar no lugar do painel de canto.
- O botão de tempo se chama "Velocidade do tempo: 3 vezes" e anuncia só o novo valor.
- As barras são decorativas; o texto ao lado diz o mesmo. Tempo e progresso **não** são anunciados enquanto correm.
- Cada oferta é um botão com o nome completo: "IA do goblin, 96 reais, Programação, médio, 12 minutos e 45 segundos, prazo de 3 semanas, difícil para você".
- Anúncios: "Trabalho aceito.", "Trabalhando.", "Trabalho em pausa.", "Você desistiu. Multa de R$ 32." e o texto dos cartões.
- Com `prefers-reduced-motion`, as barras saltam para o valor e o personagem trabalha sem coçar a cabeça nem gestos extras.
- Proteção de 400 ms em toda troca de tela, ao sentar e ao levantar. O toque em Aceitar não pode acionar Parar, nem o de Parar, Levantar.

**Painel Controles**

| | Teclado | Toque |
|---|---|---|
| Trabalhar | Clique no computador | Toque no computador |
| Acelerar o tempo | 1, 2 e 3 | Botão Tempo |
| Levantar | Esc, WASD ou setas | Botão Levantar |
| Reputação e habilidades | P | No menu |

## 51. Conferir depois de implementar

Nas telas da seção 10 e em 768 × 1024, só com o que existe em cada parte:

1. Nada é cortado nem se sobrepõe, com "Mecânica simples de luta", "Modo para dois jogadores" e R$ 12.345.678,90. Só a lista rola.
2. Em 568 × 320, o painel de trabalho não cobre o piso, e a HUD do computador cabe com quatro botões, mesmo que por cima dele.
3. "Criar jogo" não faz nada antes da 4C, nem por toque, nem por Enter.
4. A lista não muda com a janela aberta, e fechar e abrir não sorteia de novo.
5. Aceitar leva o personagem ao computador e começa sozinho. Interromper a caminhada deixa o trabalho em pausa, com 0%.
6. Levantar por cada caminho da seção 46 e continuar retoma do mesmo ponto. Janelas não levantam.
7. Em 3x, prazo, semana e trabalho correm juntos; a velocidade volta a 1x ao terminar e ao levantar.
8. Tocar rápido no botão de tempo muda um passo por toque.
9. Entrega e vencimento pagam uma vez, com o cartão certo. A conta fecha em centavos, também com 20% ou menos.
10. Um resultado com multa, estrela e nível ao mesmo tempo cabe em 320 × 568, em um cartão só.
11. Desistir nas três fases mostra antes exatamente o que cobra depois. Toque duplo em Desistir não confirma.
12. Sem saldo, a multa fica pendente, e cada pagamento retém no máximo metade.
13. Entregar no último instante da semana 12 ou 15 paga antes da multa ou da falência. Falência encerra o trabalho sem outro aviso.
14. Nova partida começa sem trabalho, com 53 pontos, nível 1 e o carro.
15. Aceitar, acelerar, levantar, continuar, entregar e desistir só com o teclado, com foco visível.
