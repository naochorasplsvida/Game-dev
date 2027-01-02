# Game Dev Simulator — Projeto inicial

> Documento de design enviado pelo dono do projeto. É a referência das regras do jogo.
> A ordem de implementação está em `docs/PLANO.md`.
> Trechos com **[decidido]** foram acrescentados ou alterados depois, por decisão do dono. A seção 18 é toda nova.

Desenvolva um jogo de simulação com temática de desenvolvimento de jogos, utilizando Pixel Art, com identidade visual própria.

O jogador começa sua jornada como desenvolvedor independente, em uma pequena empresa improvisada dentro de uma garagem, com recursos financeiros limitados e a responsabilidade de administrar seu primeiro empréstimo.

O objetivo inicial é construir uma base funcional para o simulador, priorizando qualidade, organização do código, estabilidade e possibilidade de expansão.

---

## 1. PLATAFORMAS E REQUISITOS GERAIS

O jogo deverá funcionar em:

- Computadores.
- Celulares.

Requisitos:

- Interface responsiva.
- Controles adaptados para cada plataforma.
- Pixel Art consistente.
- Sistemas organizados e independentes sempre que possível.
- Código estruturado para facilitar futuras atualizações.
- Boa otimização e desempenho.
- Não utilizar elementos visuais protegidos de outros jogos.

A identidade visual deverá ser própria, podendo utilizar referências gerais de jogos de simulação em Pixel Art.

## 2. MENU PRINCIPAL

Ao iniciar o jogo, apresentar um menu principal com:

- Continuar.
- Nova partida.
- Configurações.

Continuar

Carregar automaticamente a partida utilizada mais recentemente.

Se não existir nenhuma partida salva, a opção deverá ficar indisponível.

Nova partida

Criar automaticamente uma partida no primeiro espaço de salvamento disponível.

Não sobrescrever partidas existentes.

Se todos os espaços estiverem ocupados, informar ao jogador que é necessário excluir uma partida antes de criar outra.

Salvamentos

- Disponibilizar 3 espaços independentes.
- Permitir excluir partidas.
- Exigir confirmação antes de excluir.
- Cada partida deverá ter seu próprio progresso.
- Atribuir um nome automático inicialmente.
- Permitir renomear partidas posteriormente.

A tela de gerenciamento deverá apresentar o nome, a semana atual e o último salvamento de cada partida.

## 3. INÍCIO DA PARTIDA

Ao criar uma nova partida, o jogador deverá ser levado diretamente para a garagem.

Não implementar introdução narrativa ou tutorial obrigatório nesta versão.

A garagem deverá ser apresentada imediatamente.

## 4. AMBIENTE INICIAL — GARAGEM

O jogador começará em uma garagem retangular, cercada por paredes.

Características:

- Tamanho considerável, sem parecer um ambiente pequeno.
- Espaço suficiente para circulação.
- Personagem inicialmente no centro.
- Móveis e equipamentos deverão ocupar partes visualmente consideráveis do ambiente.
- Estilo minimalista, com Pixel Art consistente.

Colisões

Implementar colisões físicas funcionais:

- Paredes.
- Quinas.
- Móveis.
- Equipamentos.
- Outros objetos sólidos.

O personagem não poderá atravessar objetos ou paredes.

A arquitetura deverá permitir futuras expansões da garagem, atualizando automaticamente os limites físicos, a movimentação e a câmera.

## 5. CÂMERA

A câmera deverá possuir movimentação livre e independente do personagem.

Inicialização

- Ao iniciar a partida, enquadrar automaticamente a garagem inteira.
- Utilizar o zoom inicial adequado para visualizar o ambiente.

Controles

Computador:

- Arrastar o mouse com o botão apropriado pressionado.

Celular:

- Arrastar um dedo em uma área livre da tela.

Zoom

- Computador: roda do mouse.
- Celular: gesto de pinça com dois dedos.
- Implementar limites mínimos e máximos.
- Evitar que o jogador perca o ambiente de vista.
- Manter o ponto de interesse durante a aproximação ou afastamento, sempre que possível.

Centralização

Disponibilizar um botão para retornar ao enquadramento completo da garagem e ao zoom inicial.

A transição deverá ser suave.

## 6. PERSONAGEM

Utilizar um personagem padronizado para todos os jogadores.

Características:

- Proporções medianas.
- Aparência simples e reconhecível.
- Pixel Art com contornos e cores bem definidos.
- Inspiração estética geral em jogos de simulação, sem copiar personagens existentes.

Animações

Implementar:

- Idle.
- Caminhada em oito direções.

Direções:
Norte, Nordeste, Leste, Sudeste, Sul, Sudoeste, Oeste e Noroeste.

O personagem deverá manter a última direção ao parar.

Movimentos diagonais deverão ser normalizados para não serem mais rápidos que os movimentos horizontais ou verticais.

## 7. MOVIMENTAÇÃO

Implementar duas modalidades de movimentação.

Movimento manual

Computador:

- WASD.
- Setas direcionais.

Celular:

- Joystick virtual.

Movimento por destino

Ao selecionar um local da garagem, apresentar uma pequena HUD próxima ao destino, contendo:

- Andar até.
- Cancelar.

Ao escolher "Andar até", o personagem deverá caminhar automaticamente até o destino.

Ao escolher "Cancelar", a ação deverá ser encerrada.

**[decidido]** Clique duplo ou toque duplo no chão já faz o personagem andar até lá, sem passar pela HUD.

Navegação automática

Utilizar pathfinding com algoritmo A*.

Requisitos:

- Considerar o tamanho físico do personagem.
- Não atravessar obstáculos.
- Recalcular a rota quando necessário.
- Evitar mudanças desnecessárias de trajetória.
- Parar caso não exista uma rota possível.

O botão direito do mouse deverá cancelar ações de seleção e movimentação no computador.

No celular, disponibilizar um controle visual equivalente.

## 8. ECONOMIA INICIAL

O jogador começará com R$ 1.000.

Entretanto, esse dinheiro será proveniente de um empréstimo, não de capital próprio.

Contexto inicial

Ao iniciar uma nova partida, apresentar uma notificação:

"Você conseguiu o único empréstimo que lhe foi oferecido: R$ 1.000. Agora você tem 3 meses para pagar essa dívida."

A notificação deverá aparecer sem interromper a jogabilidade.

Controle financeiro

Manter separados:

- Dinheiro disponível.
- Dívida total.
- Valor já pago.
- Valor restante da dívida.

O sistema financeiro deverá atualizar os valores automaticamente após cada operação.

## 9. SISTEMA DE TEMPO SEMANAL

O jogo utilizará um calendário baseado em semanas.

Não será necessário representar a passagem de cada dia individualmente.

Progressão

- Cada semana terá duração de 5 minutos reais.
- O avanço ocorrerá automaticamente.
- O cronômetro funcionará somente enquanto o jogo estiver em execução.
- Ao fechar o jogo, a contagem será interrompida.
- Ao retornar, continuará do ponto em que parou.
- O progresso deverá ser salvo.

HUD

Apresentar permanentemente a semana atual.

Quando uma nova semana começar:

- Atualizar o indicador da HUD.
- Exibir uma notificação central com o número da nova semana.
- A notificação deverá desaparecer automaticamente após alguns segundos.
- Não bloquear os controles.

Pausa

O tempo semanal deverá ser pausado:

- Enquanto a loja estiver aberta.
- Durante todo o período em que o modo de construção estiver ativo.

Ao fechar a loja ou desativar a construção, o cronômetro deverá continuar de onde parou.

Utilizar um sistema centralizado de pausa para evitar inconsistências.

**[decidido]** O tempo também para em toda janela grande, como a da dívida e a lista de trabalhos, e quando o jogador sai do jogo ou mexe em qualquer outra coisa: outra aba, outro aplicativo ou outra janela, mesmo com o jogo ainda visível ao lado. Ele só volta a correr quando houver atividade do jogador no jogo. Ficar sem mexer, com o jogo em uso, não para o tempo. Avisos rápidos também não param.

## 10. EMPRÉSTIMO E PAGAMENTO

O empréstimo inicial será de R$ 1.000.

O prazo original será de 12 semanas, considerando 4 semanas por mês.

Pagamentos

Permitir:

- Quitar a dívida integralmente.
- Realizar pagamentos parciais.
- Escolher livremente o valor a pagar.

Não haverá parcelas fixas obrigatórias.

Regras:

- O pagamento será descontado do dinheiro disponível.
- O saldo devedor será atualizado imediatamente.
- Não permitir pagamentos superiores ao dinheiro disponível ou à dívida restante.
- **[decidido]** Enquanto o jogador não tiver um computador, não permitir pagamento que o deixe com menos do que o preço do kit básico, explicando o motivo. Sem isso, ele poderia ficar sem nenhuma forma de ganhar dinheiro.

Atraso

Caso a dívida não seja quitada após 12 semanas:

1. Aplicar multa única de 5% sobre o saldo devedor restante.
2. Conceder mais 3 semanas para quitar a dívida.
3. Se o prazo adicional terminar sem a quitação, declarar falência e encerrar a partida.

**[decidido]** A multa entra quando a semana 12 termina e a falência, quando a semana 15 termina. O jogo avisa uma semana antes de cada uma.

**[decidido]** O aviso de vencimento pergunta se o jogador quer pagar. Se ele recusar, o jogo mostra o que vai acontecer e oferece duas opções: "Pagar sozinho", em que o jogo desconta a dívida no vencimento, ou "Ir pagar", em que o próprio jogador paga.

**[decidido]** Ritmo: quem faz tudo certo, ou joga com calma e sem grandes gastos, quita a dívida entre as semanas 8 e 10.

O sistema deverá verificar se a dívida foi quitada antes de declarar a falência.

**[decidido]** Depois da quitação: mostrar um aviso de conquista. A partida continua livre, sem dívida.

**[decidido]** Depois da falência: mostrar um resumo e encerrar a partida. O espaço de salvamento fica marcado como "Falida", não pode ser continuado e só é liberado quando o jogador o excluir.

## 11. LOJA

Implementar uma loja acessível pela HUD principal.

A loja deverá abrir sobre a garagem, sem reiniciar ou descarregar o ambiente.

Organização

A interface será dividida em três áreas:

1. Prévia visual compacta do produto.
2. Informações do produto.
3. Lista vertical de produtos.

Informações

Ao selecionar um produto, apresentar:

- Nome.
- Descrição.
- Preço.
- Componentes incluídos.
- Dimensões do objeto.

Produtos iniciais

Disponibilizar somente um produto:

Kit de computador básico — R$ 300.

O kit deverá conter:

- Mesa.
- Monitor.
- Mouse.
- Teclado.
- Gabinete.
- Cadeira. **[decidido]**

**[decidido]** Aparência: monitor de tubo bege, com a tela para dentro da moldura (de lado ela não aparece) e equipamentos sem fios soltos. Sem ninguém usando, a tela fica desligada.

Todos os componentes deverão ser comercializados exclusivamente em kits completos.

Não permitir compras individuais dos componentes.

Categorias

A estrutura da loja deverá permitir categorias futuras, como:

- Computadores.
- Móveis.
- Decoração.

Inicialmente, somente a categoria de computadores precisará estar disponível.

Lista e filtros

- Produtos organizados verticalmente.
- Pequena representação visual.
- Nome e preço.
- Destaque para o produto selecionado.
- Rolagem quando necessário.
- Filtros de menor preço, maior preço e ordem alfabética. **[decidido]** Adiados até a loja ter mais produtos.
- Não implementar barra de pesquisa nesta versão.

Compra

- Selecionar produto.
- Consultar informações.
- Iniciar compra.
- Apresentar confirmação diretamente na interface.
- Permitir confirmar ou cancelar.
- Descontar o dinheiro somente após a confirmação.
- Bloquear compras sem saldo suficiente.

Ao concluir uma compra, fechar a loja e iniciar o posicionamento do produto na garagem.

**[decidido]** Nesse primeiro posicionamento, o botão "Cancelar" dá lugar a "Desistir da compra", que devolve o dinheiro e a unidade ao estoque. Ao mover um móvel que já foi colocado, o botão continua sendo "Cancelar".

**[decidido]** Dá para comprar mais de um kit, sem aviso: no futuro será possível contratar pessoas para usar os outros computadores.

Estoque inicial

Cada produto terá:

- Capacidade máxima de 5 unidades.
- Reposição global a cada 7 semanas.
- Reposição simultânea de todos os produtos.
- Contagem somente durante a execução do jogo.
- Estoque restaurado para 5 unidades após cada ciclo.

O cronômetro de estoque deverá ser independente do cronômetro de pagamento do empréstimo. **[decidido]** Ele para nas mesmas pausas da semana (loja e construção).

A interface deverá informar a quantidade disponível e o tempo restante para a próxima reposição.

## 12. MODO DE CONSTRUÇÃO

Disponibilizar um botão na HUD principal para ativar e desativar o modo de construção.

Funcionamento

Quando estiver ativo:

- Permitir selecionar móveis e equipamentos.
- Exibir HUD contextual próxima ao objeto selecionado.
- Permitir mover e reposicionar objetos.

Quando estiver desativado:

- Desabilitar a seleção de construção.
- Fechar HUDs contextuais.
- Encerrar estados relacionados à construção.
- Retornar à movimentação normal do personagem.

HUD contextual

Aparecer somente quando:

1. O jogador estiver no modo de construção.
2. Selecionar um objeto.

Opções:

- Mover.
- Fechar.

A posição da HUD deverá se adaptar ao espaço disponível, sem ultrapassar os limites da tela ou cobrir elementos importantes.

**[decidido]** "Interagir" saiu desta HUD: o computador é usado fora do modo de construção, como descreve a seção 18.

**[decidido]** Durante a construção o personagem fica parado e a câmera continua livre.

## 13. POSICIONAMENTO DOS OBJETOS

Os kits deverão ser tratados como objetos únicos.

Durante o posicionamento:

- Exibir o objeto semitransparente.
- Permitir movimentação por controles visuais. **[decidido]** Arrastar o objeto, com botões de girar, confirmar e cancelar.
- Permitir rotação. **[decidido]** Quatro direções.
- Encaixar na grade. **[decidido]** A alternância com posicionamento preciso, fora da grade, foi adiada.
- Apresentar indicadores de validade.

Grade adaptável

A garagem deverá utilizar uma grade de referência.

Cada objeto ocupará células conforme suas dimensões. **[decidido]** O kit de computador básico ocupa 3 × 2 células.

A rotação deverá atualizar a área ocupada.

Validação

Verde: posição válida.

Vermelho: posição inválida.

Não permitir posicionamento sobre:

- Paredes.
- Outros objetos sólidos.
- Áreas inacessíveis. **[decidido]** A frente do computador precisa ficar acessível ao personagem.

A colisão deverá considerar o kit completo.

Personagem

Se um objeto for confirmado sobre a posição do personagem, deslocá-lo automaticamente para a posição livre mais próxima, sem prendê-lo ou teleportá-lo para longe.

Reposicionamento

Permitir mover objetos já comprados sem pagar novamente.

Ao cancelar o reposicionamento, restaurar exatamente a posição e orientação anteriores.

Ao confirmar, liberar a posição antiga e ocupar a nova.

## 14. HUD PRINCIPAL

A HUD deverá ter estilo moderno, não necessariamente Pixel Art.

Características:

- Organização clara.
- Ícones intuitivos.
- Transparência moderada quando apropriado.
- Animações discretas.
- Boa legibilidade.
- Responsividade.

Elementos

- Dinheiro disponível.
- Botão da loja.
- Botão do modo de construção.
- Controles de câmera.
- Indicador da semana atual.

Organização sugerida

- Dinheiro no canto superior esquerdo.
- Loja no canto superior direito. **[decidido]** Substituída pelo menu geral.

**[decidido]** Menu geral: no canto superior direito, um botão redondo com três linhas abre, logo abaixo, a lista das seções disponíveis (Loja, Empréstimos e dívidas, e as que vierem). Aberto, o botão vira uma seta de voltar, que fecha a lista. Só aparecem seções que já funcionam.

- Construção em posição de fácil acesso.
- Controles de câmera integrados e discretos.

No celular, adaptar a posição dos elementos para evitar conflitos com o joystick e os gestos de câmera.

## 15. SISTEMA DE SALVAMENTO

Implementar salvamento automático e manual.

Automático

Salvar periodicamente e após acontecimentos importantes, como:

- Compras.
- Alterações financeiras.
- Posicionamento de objetos.
- Reposição de estoque.
- Avanço semanal.
- Alterações importantes no progresso.

Manual

Disponibilizar opção para salvar quando o jogador desejar.

Dados

Preservar:

- Dinheiro.
- Dívidas.
- Objetos e posições.
- Orientação dos objetos.
- Semana atual.
- Tempo restante da semana.
- Estoque.
- Tempo restante para reposição.
- Progresso geral.

Garantir consistência dos dados e proteção contra salvamentos incompletos.

## 16. RESPONSIVIDADE E QUALIDADE

Todos os sistemas deverão funcionar corretamente em computadores e celulares.

Verificar especialmente:

- HUD.
- Loja.
- Câmera.
- Movimentação.
- Modo de construção.
- Posicionamento de objetos.
- Notificações.
- Salvamento.

Evitar elementos sobrepostos, controles inacessíveis e interfaces cortadas.

## 17. ORIENTAÇÕES DE DESENVOLVIMENTO

Priorizar a implementação em etapas.

Não implementar todos os sistemas de uma só vez.

Ordem recomendada:

1. Estrutura inicial do projeto.
2. Garagem e câmera.
3. Personagem e movimentação.
4. Colisões.
5. HUD principal.
6. Sistema financeiro e calendário semanal.
7. Loja e compra do kit.
8. Modo de construção e posicionamento.
9. Salvamento.
10. Integração, testes e otimização.

Após cada etapa:

- Testar o funcionamento.
- Corrigir erros.
- Verificar compatibilidade com computador e celular.
- Evitar regressões em sistemas já implementados.

Não utilizar funcionalidades fictícias ou botões sem funcionamento.

Não substituir sistemas funcionais por simulações visuais.

A implementação deverá priorizar sistemas reais, integrados e persistentes.

## 18. COMPUTADOR, TRABALHOS E CRIAÇÃO DE JOGOS **[decidido]**

É a forma de ganhar dinheiro. Itens marcados com *(sugestão)* completam as decisões e ainda não foram confirmados pelo dono.

### Usar o computador

Fora do modo de construção, clicar no computador abre uma pequena HUD ao lado dele com:

- Trabalhos rápidos.
- Criar jogo.

No computador, essas opções substituem "Andar até": se o personagem estiver longe, ele vai até lá sozinho antes de começar a trabalhar.

### Carro

**[decidido]** A garagem começa com um carro entre as faixas amarelas, na frente do portão: colunas 6 a 9 e linhas 0 a 4 da grade. O visual é de um carro antigo, dos anos 60 ou 70, levemente sujo e com ferrugem em algumas partes. Tocar nele abre a HUD contextual com duas opções: "Sair" e "Vender carro".

**[decidido]** "Sair" só fecha a HUD, como no chão e no computador. "Vender carro" paga R$ 450. O carro é um item inicial: o jogador vende se quiser, e depois de vendido ele não volta naquela partida.

### Habilidades

O personagem tem três habilidades, cada uma com seu nível: **Programação**, **Arte** e **Design**. Elas sobem com o trabalho e valem tanto para os trabalhos rápidos quanto para os jogos próprios.

### Trabalhos rápidos

**[decidido]** "Trabalhos rápidos" abre uma interface própria, para o jogador focar nela. Até a Etapa 4C, "Criar jogo" aparece no computador, mas sem poder ser tocado.

Uma interface lista os trabalhos disponíveis no momento, com tipo, tempo, dificuldade, habilidade usada, prazo e pagamento. Exemplos de tipo: mecânica de velocidade, ataque simples, IA do goblin.

- **Disponibilidade:** cada trabalho fica na lista por um tempo próprio e some quando ele acaba. Depois de um intervalo aleatório pode surgir outro. **[decidido]** Nas primeiras 8 semanas sempre há alguns trabalhos fáceis; depois disso a lista pode ficar vazia às vezes.
- **Limite:** um trabalho aceito por vez. Para pegar outro, é preciso entregar ou desistir do atual.
- **Dificuldade:** comparada com o nível da habilidade usada. Um trabalho difícil demais demora mais e sai com qualidade menor, pagando menos. **[decidido]** A lista avisa "Difícil para você", mas deixa aceitar.
- **Execução:** o personagem senta ao computador e uma barra mostra o progresso. Ele pode levantar quando quiser; o trabalho para e continua de onde parou.
- **Prazo:** em semanas. **[decidido]** Se o prazo acabar antes de o trabalho ficar pronto, o pagamento segue a parte feita, com um desconto a mais. Exemplo do dono: 80% pronto em um trabalho de R$ 1.000 paga cerca de R$ 750. Substitui a regra anterior de cancelar sem pagamento.
- **Valores:** **[decidido]** variam conforme o trabalho. Exemplos do dono: script básico de corrida, R$ 100; mecânica simples de luta, R$ 60. Os trabalhos de R$ 1.000 ficam para mais à frente.
- **Reputação:** **[decidido]** é uma nota, e cada 20 pontos valem uma estrela. O jogador começa com 53 pontos, ou seja, 2 estrelas com uma folga. Entregar no prazo aumenta a nota; não concluir a tempo reduz. Com reputação menor, aparecem menos trabalhos difíceis e de recompensa maior.
- **Desistir:** **[decidido]** o jogador não recebe nada e sempre paga uma multa. No meio ou perto do fim do trabalho, perde de 6 a 8 pontos de nota; logo depois de aceitar ou no início, perde menos. Se faltar dinheiro para a multa, metade de cada pagamento seguinte vai para ela até quitar.
- **Acelerar o tempo:** **[decidido]** enquanto o personagem trabalha, um botão acelera o tempo em até 3 vezes. Prazo, dívida e trabalho aceleram juntos.

### Criar jogo

Versão simples, já na primeira versão do projeto.

1. **Escolhas:** nome, gênero, tema e tamanho. Gênero e tema combinam bem ou mal entre si. O tamanho define quanto demora, quanto custa e quanto pode render.
2. **Custo:** pago no início. Jogo pequeno é gratuito ou quase; médio e grande custam mais.
3. **Desenvolvimento em três fases:** pré-produção, produção e finalização. Em cada fase o jogador divide o esforço entre Programação, Arte e Design. Cada gênero pede uma divisão diferente, e as habilidades do personagem definem a qualidade.
4. **Lançamento:** o jogo recebe uma nota de 0 a 10, com comentários curtos sobre o que foi bem ou mal.
5. **Vendas:** rendem dinheiro por algumas semanas, fortes no início e caindo depois.

*(sugestão)* Um jogo próprio em desenvolvimento por vez.

### Animações no computador

Valem para trabalhos rápidos e para criar jogo.

- **Personagem:** senta na cadeira, trabalha sentado e levanta. Trabalhando, alterna entre digitar e mexer no mouse; de vez em quando coça a cabeça ou para um tempo pensando.
- **Monitor:** mostra, de forma simples, código sendo escrito e, às vezes, o jogo rodando, como se o personagem o estivesse testando. Essa animação só aparece quando a frente do monitor está visível.
- **Painel:** um pequeno painel acima do computador mostra só o progresso do trabalho rápido ou da criação do jogo.
- Sem trabalho em andamento, essas animações não tocam, o painel some e a tela fica desligada.

### Os dois ao mesmo tempo

O jogador pode ter um jogo próprio e um trabalho rápido, mas só um avança. O outro fica em pausa. O jogador escolhe qual priorizar; o padrão é o trabalho rápido.

### A definir pelo balanceamento

Pagamentos, durações, prazos, descontos por atraso, pontos de reputação ganhos e perdidos, multa por desistir, frequência dos trabalhos, evolução das habilidades, lista de gêneros e temas, combinações, custos por tamanho e curva de vendas.

Meta: jogando bem, dá para comprar o kit e quitar a dívida no prazo; jogando mal, é possível falir. Nenhuma opção deve ser sempre a melhor.

## OBJETIVO DA PRIMEIRA VERSÃO

Entregar uma primeira versão jogável na qual o jogador consiga:

1. Iniciar uma partida.
2. Entrar na garagem.
3. Controlar o personagem.
4. Movimentar a câmera.
5. Visualizar e administrar os R$ 1.000 do empréstimo.
6. Acompanhar a passagem das semanas.
7. Abrir a loja e comprar o kit inicial.
8. Posicionar e reposicionar o computador.
9. Utilizar o modo de construção.
10. Salvar e carregar seu progresso.
11. **[decidido]** Ganhar dinheiro com trabalhos rápidos e evoluir as habilidades.
12. **[decidido]** Criar, lançar e vender um jogo próprio.

A prioridade é entregar uma base funcional, estável e expansível, em vez de implementar muitos sistemas superficialmente.
