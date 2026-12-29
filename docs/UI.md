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
| selecionado | Fechar, toque curto em área livre, Esc ou botão direito | construção |
| selecionado | Toque curto em outro móvel | selecionado (o outro) |
| selecionado | Toque curto no mesmo móvel | selecionado (nada muda, para um toque duplo não fechar) |
| selecionado | Sair ou B | normal |
| movendo | Confirmar ou Enter, posição válida | construção, com o aviso "Móvel posicionado." |
| movendo | Confirmar ou Enter, posição inválida | movendo, com o motivo em destaque |
| movendo | Cancelar, Esc ou botão direito | selecionado, com posição e rotação originais |
| movendo | Sair ou B | normal, com posição e rotação originais |
| movendo | Toque curto em qualquer lugar da garagem | movendo (nada muda) |

- **Esc e botão direito** voltam um nível por vez: movimento, seleção, modo. Se o painel Controles estiver aberto, Esc fecha só ele. No modo normal, o botão direito não faz nada nesta etapa.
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

**Móveis acessíveis.** Na construção, crie na HUD um `button` transparente por móvel, com o nome dele, sobre o desenho e com `pointer-events: none`. Ele recebe Tab e mostra o contorno de foco. Remova ao sair e desative ao mover.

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
