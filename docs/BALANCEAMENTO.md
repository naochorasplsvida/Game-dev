# Balanceamento — trabalhos rápidos e reputação (Etapa 4B)

Números para implementar a Etapa 4B. As regras estão no `docs/GDD.md`, seções 9, 10 e 18; se algo divergir, vale o GDD.

- **[dono]**: decisão do dono. Não mudar sem perguntar a ele.
- **[proposta]**: valor do balanceamento, calculado ou simulado. Pode ser ajustado depois que o dono jogar.

## Metas

| Meta | Origem |
|---|---|
| Quem faz tudo certo, ou joga com calma e sem grandes gastos, quita entre as semanas 8 e 10 | [dono] |
| Jogando mal, é possível falir. Manter a dificuldade atual e ajustar depois de jogar | [dono] |
| Nenhuma opção é sempre a melhor | [dono] |

O jogador começa com os R$ 1.000 que deve. Com um kit de R$ 300, precisa ganhar R$ 300 para quitar; cada kit a mais soma R$ 300.

## Unidades e arredondamento [proposta]

- Dinheiro em centavos inteiros e tempo em milissegundos de jogo. Uma semana tem 300.000 ms.
- **Pagamentos ao jogador:** para baixo.
- **Parte do pagamento retida para a multa pendente:** para baixo; o centavo que sobra fica com o jogador.
- **Multa por desistir:** dá sempre centavos inteiros com os valores da tabela. Se um valor novo não der, para cima, como a multa da dívida.
- Multiplicar tudo antes de dividir, uma vez só. Não arredondar a porcentagem pronta no meio da conta.

## Trabalhos

Nomes e valores da mecânica de luta (R$ 60) e do script de corrida (R$ 100): [dono]. O resto: [proposta], com nomes, habilidades e descrições do `game-designer`.

| Trabalho | Faixa | Habilidade | Paga | Minutos de jogo | Prazo | Pontos | Minutos reais a 3x | Descrição |
|---|---|---|---|---|---|---|---|---|
| Corrigir a pontuação | Fácil | Programação | R$ 15 | 1,5 | 1 semana | +1 | 0:30 | Os pontos somam errado. Ache o erro. |
| Desenhar ícones | Fácil | Arte | R$ 20 | 2 | 1 | +1 | 0:40 | Ícones simples para os botões. |
| Ajustar o pulo | Fácil | Design | R$ 30 | 3 | 2 | +2 | 1:00 | Deixe o pulo gostoso de controlar. |
| Visual do menu | Fácil | Arte | R$ 45 | 5 | 2 | +3 | 1:40 | Fundo, título e botões do menu. |
| Mecânica simples de luta | Fácil | Design | R$ 60 | 6 | 3 | +3 | 2:00 | Defina golpes, alcance e dano. |
| Script básico de corrida | Fácil | Programação | R$ 100 | 10,5 | 4 | +5 | 3:30 | Faça o carro acelerar, frear e virar. |
| Itens do inventário | Médio | Arte | R$ 80 | 6 | 2 | +4 | 2:00 | Desenhe poções, armas e chaves. |
| IA do goblin | Médio | Programação | R$ 120 | 8,5 | 3 | +5 | 2:50 | O goblin deve perseguir e atacar. |
| Fase completa | Médio | Design | R$ 160 | 11,5 | 4 | +6 | 3:50 | Monte uma fase do início ao fim. |
| Animações do chefe | Difícil | Arte | R$ 200 | 9,5 | 3 | +6 | 3:10 | Anime os ataques de um chefe enorme. |
| Modo para dois jogadores | Difícil | Programação | R$ 280 | 13 | 4 | +7 | 4:20 | Duas pessoas jogando na mesma tela. |
| Sistema de missões | Difícil | Design | R$ 400 | 18 | 6 | +8 | 6:00 | Crie missões, objetivos e prêmios. |
| Base de um jogo | Grande | Programação | R$ 600 | 18 | 6 | +8 | 6:00 | O código que faz o jogo funcionar. |
| Arte completa de um jogo | Grande | Arte | R$ 800 | 24 | 8 | +9 | 8:00 | Personagens, cenários e telas. |
| Jogo encomendado | Grande | Design | R$ 1.000 | 28 | 9 | +10 | 9:20 | Planeje um jogo inteiro para o cliente. |

- **Minutos de jogo** são os minutos reais a 1x, trabalhando sem parar e com o nível pedido.
- **Prazo:** conta a partir do momento em que o trabalho é aceito, não da virada da semana.
- **Entrega:** automática ao chegar a 100%.
- **Habilidade:** fixa em cada trabalho, sem sorteio. Toda faixa tem trabalhos das três.

### Por que trabalhos tão longos

A duração é o que segura a meta. Com R$ 100 em 5 minutos, metade das partidas perfeitas quitaria na semana 4; com 10,5 minutos, na semana 8. A espera é compensada pela aceleração e pelos trabalhos curtos.

## Nível da habilidade [proposta]

| Faixa | Fácil | Médio | Difícil | Grande |
|---|---|---|---|---|
| Nível pedido | 1 | 3 | 5 | 6 |

Para cada nível que falta, o trabalho demora 25% a mais e paga 10% a menos:

- `faltam = max(0, nível pedido − nível do personagem)`
- `duração = duração da tabela × (4 + faltam) / 4`
- `qualidade = 100 − 10 × faltam`, em %. A menor possível é 50%.
- `pagamento no prazo = valor × qualidade / 100`

Ter nível acima do pedido não dá bônus. O nível vale o do momento em que o trabalho é aceito e não muda no meio. "Difícil para você" aparece quando `faltam` é 1 ou mais.

Rendimento em R$ por semana trabalhada, sem parar. Mostra por que nenhuma faixa é sempre a melhor:

| Nível | Fácil | Médio | Difícil | Grande |
|---|---|---|---|---|
| 1 | 45 a 50 | 36 a 38 | 29 a 32, estoura o prazo | 34 a 36, estoura o prazo |
| 3 | 45 a 50 | 67 a 71 | 56 a 59 | 66 a 70, estoura o prazo |
| 5 | 45 a 50 | 67 a 71 | 105 a 111 | 120 a 129 |
| 6 | 45 a 50 | 67 a 71 | 105 a 111 | 167 a 179 |

### Subida de nível

Cada habilidade conta os minutos de jogo trabalhados em trabalhos dela, mesmo nos abandonados ou vencidos.

| Nível | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| Total de minutos | 10 | 22,5 | 37,5 | 55 | 75 |

Nenhum trabalho pede mais que o nível 6. Níveis maiores ficam para a Etapa 4C, se os jogos próprios precisarem.

## Prazo vencido

O pagamento segue a parte pronta, com um desconto a mais; 80% de R$ 1.000 paga cerca de R$ 750 [dono]. A fórmula é [proposta]: parte pronta menos um quarto do que faltou, sem ficar abaixo de zero.

`pagamento = piso(valor × qualidade × max(0, 5 × feito − total) / (4 × total × 100))`

`valor` em centavos, `qualidade` em %, `feito` e `total` em ms. `total` já inclui o aumento por nível. Com 20% pronto ou menos, não paga nada.

| Valor | Qualidade | Pronto | Conta em centavos | Paga |
|---|---|---|---|---|
| R$ 1.000 | 100% | 80% | 75.000 | R$ 750,00 |
| R$ 100 | 100% | 99% | 9.875 | R$ 98,75 |
| R$ 100 | 100% | 80% | 7.500 | R$ 75,00 |
| R$ 60 | 100% | 50% | 2.250 | R$ 22,50 |
| R$ 120 | 80% | 70% | 6.000 | R$ 60,00 |
| R$ 45 | 100% | 33% | 731,25 | R$ 7,31 |
| R$ 15 | 100% | 77% | 1.068,75 | R$ 10,68 |
| R$ 100 | 100% | 20% | 0 | R$ 0,00 |

Entregar incompleto nunca paga mais do que terminar.

## Reputação

Começa em 53 pontos; cada 20 pontos valem uma estrela; entregar no prazo sobe e não concluir desce; desistir no meio ou perto do fim tira de 6 a 8, e no início tira menos [dono]. O resto é [proposta]:

- Vai de 0 a 100. Estrelas: `piso(pontos / 20)`.
- A quinta estrela só existe com 100 pontos, e qualquer perda volta para 4. Por isso, mostrar os pontos, não só as estrelas.

| Situação | Pontos |
|---|---|
| Entregou no prazo | +1 a +10, na tabela de trabalhos |
| Prazo venceu com 75% ou mais pronto | −3 |
| Prazo venceu com 50% ou mais, e menos de 75% | −4 |
| Prazo venceu com menos de 50% | −6 |

## Desistir

Não recebe nada e sempre paga multa [dono]. Porcentagens e limites: [proposta].

| Fase | Limite | Pontos | Multa sobre o valor da tabela | No trabalho de R$ 100 |
|---|---|---|---|---|
| Início | Menos de 25% | −3 | 10% | R$ 10 |
| Meio | De 25% a menos de 75% | −6 | 20% | R$ 20 |
| Perto do fim | 75% ou mais | −8 | 30% | R$ 30 |

- **A fase é o maior valor entre a parte pronta e a parte do prazo já gasta.** Sem isso, quem ficou parado desistiria no último instante pagando como "início".
- **Multa mínima:** R$ 5.
- Mostrar a multa e os pontos antes de confirmar.
- Conferido em 36.400 combinações no último quarto do prazo: desistir nunca sai melhor do que deixar vencer.

### Multa pendente

Sem dinheiro para a multa, metade de cada pagamento seguinte vai para ela até quitar [dono]. Detalhes [proposta]:

1. Ao desistir, cobrar o que houver em caixa. O dinheiro nunca fica negativo. O que faltar soma à multa pendente.
2. A cada pagamento, inclusive o de prazo vencido: `retido = min(multa pendente, piso(pagamento / 2))`.
3. Sem juros, separada do empréstimo. Não impede quitar a dívida nem causa falência por si só.
4. Exemplo: multa de R$ 30 com R$ 12 em caixa deixa R$ 18 pendentes. Um pagamento de R$ 20 vira R$ 10 para o jogador e R$ 10 para a multa; faltam R$ 8.

## Lista de trabalhos

Sempre há trabalhos fáceis nas 8 primeiras semanas; depois a lista pode ficar vazia; menos reputação traz menos trabalhos difíceis e caros; os de R$ 1.000 ficam para mais à frente [dono]. Os números são [proposta].

| Estrelas | Fácil | Médio | Difícil | Grande |
|---|---|---|---|---|
| 0 | 90% | 10% | 0 | 0 |
| 1 | 75% | 25% | 0 | 0 |
| 2 | 60% | 35% | 5% | 0 |
| 3 | 50% | 40% | 10% | 0 |
| 4 | 40% | 38% | 17% | 5% |
| 5 | 35% | 33% | 22% | 10% |

- Dentro da faixa, todos os trabalhos têm a mesma chance.
- **Nova oferta:** a cada 1,5 a 5,5 minutos de jogo, se houver menos de 6 na lista.
- **Tempo na lista:** de 5 a 15 minutos de jogo.
- **Garantia:** até o fim da semana 8, pelo menos 2 fáceis disponíveis; se faltar, criar na hora.
- A lista muda pelo tempo de jogo e é salva. Abrir e fechar a janela não pode sortear de novo.

## Tempo e aceleração

- Acelerar em até 3 vezes enquanto o personagem trabalha; prazo, dívida e trabalho aceleram juntos [dono].
- O tempo para quando o jogador sai do jogo ou mexe em outra coisa. Ficar sem mexer com o jogo em uso não para o tempo [dono].
- Opções 1x, 2x e 3x. Volta a 1x quando o trabalho termina ou o personagem se levanta [proposta].
- Trabalho, prazo, ofertas e semana usam o mesmo relógio. A aceleração, então, não muda nenhuma conta deste documento, só os minutos reais.

Minutos reais até quitar, sem contar o tempo em janelas e pausas (10% / metade / 90% das partidas):

| Perfil | 1x | Sempre a 3x |
|---|---|---|
| Perfeito | 34 / 38 / 44 | 13 / 15 / 17 |
| Calmo | 44 / 48 / 56 | 23 / 26 / 30 |

## Resultado da simulação

5.000 partidas por perfil, com sementes fixas. "Uso" é a parte do tempo de jogo em que o personagem trabalha.

| Perfil | Uso | Semana em que quita (10% / metade / 90%) | Entre 8 e 10 | Falência | Reputação no fim |
|---|---|---|---|---|---|
| Perfeito | 95% | 7 / 8 / 9 | 80% | 0% | 90 |
| Calmo | 78% | 9 / 10 / 12 | 64% | 0,2% | 81 |
| Só fáceis | 85% | 8 / 9 / 10 | 95% | 0% | 83 |
| Mais caro, com calma | 78% | 10 / 12 / 14 | 15% | 3% | 60 |
| Mais caro, sem terminar | 50% | 14 / 15 / 15 | 0% | 96% | 43 |
| Desiste de 40% | 75% | 11 / 13 / 15 | 1% | 64% | 39 |
| Distraído | 40% | não quita | 0% | 100% | 59 |
| Calmo com 3 kits | 78% | não quita | 0% | 100% | 78 |
| Parado | 0% | não quita | 0% | 100% | 53 |

A meta é atingida na metade das partidas, não em todas: 19% dos perfeitos quitam antes da semana 8 e cerca de um terço dos calmos passa da 10.

**Desistir uma ou duas vezes, entre os cinco primeiros trabalhos:**

| Perfil | Vezes | Semana em que quita | Entre 8 e 10 | Até a 12, sem a multa de 5% | Falência |
|---|---|---|---|---|---|
| Perfeito | 1 | 8 / 9 / 11 | 86% | 99% | 0% |
| Perfeito | 2 | 8 / 10 / 12 | 71% | 95% | 0,1% |
| Calmo | 1 | 10 / 11 / 13 | 24% | 79% | 3% |
| Calmo | 2 | 11 / 12 / 14 | 5% | 55% | 7% |

O perfeito ainda cumpre a meta. O calmo costuma passar da semana 10, mas quase sempre se recupera. O que atrasa é o tempo perdido, não a cobrança da multa: quem paga a dívida aos poucos e fica sem caixa, e portanto com multa pendente, teve o mesmo resultado.

**Folga do calmo conforme o uso do tempo:** 80% → 0,1% de falência; 70% → 2%; 60% → 10%; 55% → 26%; 50% → 87%.

### Limitações

- Representa o modelo, não jogadores reais. O uso do tempo e as pausas de cada perfil são suposições.
- Não inclui "Criar jogo". A Etapa 4C muda a renda e exige refazer as contas.
- Não foi simulado quem larga um trabalho quando surge outro melhor.
- Em 40 semanas, com 1.000 partidas por perfil: a quarta estrela vem perto da semana 13 para o perfeito e da 17 para o calmo; o trabalho de R$ 1.000 apareceu em 64% das partidas do perfeito, raramente antes da 14; depois da semana 8, quem só aceita fáceis passou 39% do tempo sem trabalho que aceitasse, contra 12% do calmo e 1% do perfeito.

Para refazer: `python3 ferramentas/simular_trabalhos.py`. Ao mudar um valor aqui, mudar lá também.

## O que observar quando o dono jogar

| Observar | Sinal de problema | O que ajustar primeiro |
|---|---|---|
| Espera na barra | Fica sempre em 3x ou larga o jogo | Mais trabalhos curtos, mantendo cerca de R$ 50 por semana trabalhada |
| Semana em que quitou | Antes da 7 ou depois da 11, sem ter desistido nem comprado demais | Duração dos trabalhos fáceis |
| Tempo sem trabalhar | Mais de 40% do tempo de jogo | Entender o motivo antes de mudar números |
| Perda de pontos | Não entende por que perdeu | Texto, antes dos valores |
| Kits extras | Comprou 2 ou 3 achando que ajudariam | Descrição do kit. Com 3, o modelo sempre vai à falência |
| Lista depois da semana 8 | Nunca vazia, ou sem nada que consiga fazer | Ritmo das ofertas e chances por estrela |
| Estrelas | Sobem sem esforço ou não mudam nada | Pontos por entrega |
