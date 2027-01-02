# Plano de desenvolvimento

## Regras de execução

1. Uma etapa por vez, sem começar a próxima antes de concluir e testar a atual.
2. Prioridade para o que deixa o jogo jogável mais cedo.
3. Nada de funcionalidade futura antecipada, interface falsa ou botão sem função.
4. Código organizado para crescer, sem reescrever o que já funciona.
5. Ao concluir cada etapa, relatar: o que foi implementado, o que foi testado, problemas corrigidos, problemas que restam, arquivos alterados e próxima etapa.

## Etapas

| Etapa | Conteúdo | Situação |
|---|---|---|
| 1. Protótipo jogável | Garagem, personagem, oito direções, colisão com paredes, câmera, HUD básica | Concluída |
| 2. Interação e construção | Modo de construção, seleção, HUD contextual, grade, posicionamento, validade, rotação, reposicionamento, colisão com objetos; "Andar até" | Concluída |
| 3. Economia e loja | R$ 1.000 do empréstimo, loja, kit básico, confirmação, saldo, estoque e reposição | Concluída |
| 4. Calendário, finanças e renda | Semanas de 5 minutos, notificações, pausa, pagamentos, multa, prazo extra, falência; trabalhos rápidos; criar jogo | 4A concluída; 4B e 4C a fazer |
| 5. Salvamento | Automático, manual, três espaços, criar, carregar, excluir, renomear | A fazer |
| 6. Integração e otimização | Verificação geral em computador e celular, correções | A fazer |

## Decisões da Etapa 1

- **Tecnologia:** Phaser 4.3, TypeScript e Vite. Roda no navegador do computador e do celular, sem instalação.
- **Garagem:** 16 × 10 células de 32 px. Desenho, colisão e limites da câmera derivam do tamanho, então ampliar é mudar dois números em `src/regras/garagem.ts`.
- **Colisão própria:** só a área dos pés colide. As mesmas regras servirão para validar posições na Etapa 2.
- **Câmera:** independente do personagem, como no GDD. Botão esquerdo ou do meio arrasta; o direito fica livre para "cancelar".
- **HUD:** em HTML, com estilo moderno. Loja, construção e semana só aparecem quando funcionarem.

## Decisões do dono antes da Etapa 2

Detalhes no `docs/GDD.md`, nos trechos com **[decidido]** e na seção 18.

- **Renda:** trabalhos rápidos e criação de jogos, os dois no computador e fora do modo de construção.
- **Evolução:** três habilidades (Programação, Arte e Design).
- **Criar jogo:** entra em versão simples já na primeira versão.
- **Dívida:** quitar libera a partida; falir a encerra. Sem computador, o pagamento não pode deixar menos do que o preço do kit.
- **Construção:** kit de 3 × 2 células com cadeira, quatro rotações, personagem parado e frente acessível.
- **Adiados:** filtros da loja e posicionamento fora da grade.

## Regras sugeridas, a confirmar antes de cada etapa

| Etapa | Situação | Regra proposta |
|---|---|---|
| 3 | Fechar o jogo antes de colocar um kit comprado | Desfaz a compra |
| 5 | Onde salvar e sair | Um botão de menu. Manual e automático gravam no mesmo espaço |
| 5 | Conteúdo de Configurações | Só opções com efeito real, como tamanho da interface e menos animações |

Confirmadas para a Etapa 3 (detalhes no `docs/GDD.md`, seção 11): "Desistir da compra" devolve dinheiro e estoque; a reposição para nas pausas da semana; mais de um kit é permitido, sem aviso, porque no futuro haverá contratação de pessoas.

Confirmadas para a Etapa 4 (detalhes no `docs/GDD.md`, seções 9, 10, 14 e 18): menu geral no lugar do botão da loja; pausa em toda janela grande e em segundo plano; multa ao fim da semana 12 e falência ao fim da 15, com aviso uma semana antes; trabalhos fáceis garantidos só nas 8 primeiras semanas; aviso "Difícil para você" sem impedir; pagamento proporcional ao que ficou pronto no prazo; reputação em nota, com uma estrela a cada 20 pontos e início em 53; multa e perda de nota ao desistir; escolha de pagamento no aviso de vencimento da dívida; quitação entre as semanas 8 e 10.

Podem esperar: contratar pessoas, vender ou remover objetos, som e música.

## Etapas detalhadas

`qa-testador` e `revisor-codigo` fecham cada entrega. Todos os critérios valem para computador e celular.

**Etapa 2A. Construção**
1. Preparar: estado da partida em dados simples e com versão, recomeçar a cena, separar toque de arraste, botão direito sem o menu do navegador (`programador`)
2. Arte do kit nas quatro rotações (`designer-2d`) e HUD contextual (`ui-ux`)
3. Mapa de onde se pode andar, validação, mover, girar, cancelar, colisão e ordem de desenho (`programador`)

Pronto quando: o kit é movido, girado e confirmado sem mexer na câmera por engano; posição inválida fica vermelha e não confirma; cancelar restaura posição e rotação exatas; o personagem não atravessa o kit nem fica preso, mesmo se ele for posto em cima dele; a HUD não sai da tela.

**Etapa 2B. "Andar até"**
1. Rota com A*, "Andar até" e "Cancelar", com botão direito e equivalente no celular (`programador`, `ui-ux`)

Pronto quando: o personagem contorna o kit, para se não houver rota e pode ser interrompido a qualquer momento.

**Etapa 3. Economia e loja**
1. Conferir preço, estoque e ciclo (`balanceamento`)
2. Dívida registrada, compra, estoque, relógio e pausa centralizada (`programador`)
3. Loja (`ui-ux`, `designer-2d`) ligada ao posicionamento, sem o kit provisório (`programador`)

Cuidado apontado na revisão da 2A: o código de construção só move objetos que já estão na partida. Para um kit recém-comprado, ajustar `confirmar` (não acrescentaria o kit, e o jogador perderia o que pagou), `voltar` (levaria a "selecionado", que não existe para ele) e `Moveis.mostrar` (não desenha kit novo nem remove o que saiu da lista). O botão "?" também precisa ceder o canto superior direito para a loja.

Cuidado apontado na revisão da 2B: `Teclado`, `Andar`, `Construcao` e `Hud` escutam o teclado da janela, cada um por si. Com a loja aberta, bloquear os comandos da garagem em um só ponto, junto da pausa centralizada.

Pronto quando: a partida começa sem kit, com R$ 1.000 e dívida de R$ 1.000; só a confirmação desconta R$ 300, uma vez, mesmo com toque duplo; compra sem saldo ou estoque é bloqueada com o motivo; o tempo para na loja e na construção e continua do mesmo ponto; o estoque volta a 5 após 7 semanas.

**Etapa 4A. Calendário e dívida**
1. Menu geral no lugar do botão da loja, semana na HUD, avisos (incluindo o do empréstimo) e tela "Empréstimos e dívidas" (`ui-ux`)
2. Calendário, pagamentos, multa, prazo extra, falência e nova partida (`programador`)

Pronto quando: o menu geral abre a loja e a dívida, e só mostra seções que funcionam; a semana muda a cada 5 minutos sem travar os controles; pagamentos atualizam os valores e recusam excesso; a multa de 5% entra uma só vez; a falência nunca ocorre com a dívida quitada; "Nova partida" recomeça sem recarregar.

Concluída. Falta testar em aparelho real, Safari, Firefox e leitor de tela real. Sem renda até a 4B, a partida normal não pode ser quitada depois de comprar o computador. Com a página ampliada a 300%, o cartão da multa ainda cobre a câmera.

**Carro na garagem** (pedido do dono, antes da 4B): desenho (`designer-2d`), HUD com "Sair" e "Vender carro" (`ui-ux`), valor (`balanceamento`), lugar, colisão e venda (`programador`). Ver `docs/GDD.md`, seção 18.

**Etapa 4B. Trabalhos rápidos e habilidades**

Em partes, a pedido do dono, começando pelos menus e HUDs. O link só recebe botões que já funcionam.

1. Regras da reputação (`game-designer`), valores simulados (`balanceamento`), telas (`ui-ux`), animações do personagem (sentar, digitar, mouse, coçar a cabeça, pensar, levantar) e do monitor, nas quatro rotações (`designer-2d`) e código (`programador`)

Pronto quando: a lista muda sozinha com o tempo; o trabalho pausa ao levantar e continua ao voltar; prazo, parte pronta e dificuldade mudam o pagamento; a reputação muda os trabalhos oferecidos; as habilidades sobem; dá para comprar o kit e quitar a dívida no prazo jogando bem, e falir jogando mal.

Decidido pelo dono: acelerar o tempo em até 3 vezes enquanto o personagem trabalha; manter a dificuldade da simulação e ajustar depois que ele jogar; multa por desistir sem saldo sai de metade dos pagamentos seguintes. Os valores propostos estão em `docs/BALANCEAMENTO.md`.

Notas da revisão da Etapa 4A:
- `passarTempo` precisa parar também no fim do trabalho e no prazo. O pagamento entra antes da virada da semana, para quem termina no último instante da semana 12 ou 15 poder quitar.
- O tempo acelerado multiplica depois do limite de 5 s por quadro.

Notas da revisão da Etapa 3 sobre o relógio:
- `passarTempo` termina cedo quando ainda falta tempo para repor o estoque. Separar a reposição em função própria antes de acrescentar semana, prazos e trabalhos.
- O progresso do trabalho avança dentro de `passarTempo`, não com o tempo limitado do `update`; senão, em aparelho lento, o prazo correria mais rápido que o trabalho.
- Guardar um só tempo acumulado e derivar dele a semana e a reposição.

Notas do balanceamento (conferência da Etapa 3, a confirmar com o dono):
- O jogador começa com o dinheiro que deve, então só precisa ganhar o que gastar: R$ 300 com um kit, ou R$ 25 por semana desde o início.
- Ponto de partida antigo, a recalcular: R$ 100 a R$ 120 por semana inteira trabalhada. Quitaria a dívida perto da semana 3, e a meta do dono é entre a 8 e a 10. Vem de uma simulação com perfis supostos, não de jogadores reais.
- Trabalhos, vendas e prazos usam o mesmo relógio que pausa; senão, a loja aberta renderia dinheiro sem gastar prazo.
- Fim das semanas 12 e 15: conferir a quitação antes da multa e da falência. Multa arredondada para cima, em centavos.
- Se um dia der para vender o computador ou comprar decoração, a reserva de R$ 300 precisa valer também para esses gastos.

**Etapa 4C. Criar jogo, versão simples**
1. Gêneros, temas e combinações (`game-designer`), valores (`balanceamento`), telas (`ui-ux`) e código (`programador`)

Pronto quando: um jogo passa pelas três fases, é lançado, recebe nota explicada e vende por algumas semanas; trabalho rápido e jogo próprio nunca avançam juntos e a prioridade pode ser trocada; nem os trabalhos nem os jogos são sempre a melhor escolha.

**Etapa 5A. Salvamento automático de uma partida**
Nota da revisão da Etapa 4A: guardar também a pergunta do vencimento ainda não mostrada e a causa da falência, que hoje se perdem ao recomeçar a cena.

**Etapa 5B. Menu principal, três espaços, salvar, renomear, excluir e Configurações**

Pronto quando: reabrir restaura tudo o que o GDD lista na seção 15; um salvamento corrompido recupera a cópia anterior; com três partidas nada é sobrescrito; sem armazenamento disponível, o jogo funciona e avisa que não vai salvar.

**Etapa 6. Integração, testes e otimização**

Pronto quando: os 12 objetivos do GDD funcionam em sequência; foi jogado em computador, Android e iPhone reais; uma partida de 15 semanas (75 minutos) termina sem erro nem lentidão crescente.

## Riscos

1. **Tédio:** cada semana dura 5 minutos. Jogar a Etapa 4B cedo e ajustar.
2. **Tamanho da Etapa 4:** ficou a maior do projeto. As entregas 4A, 4B e 4C são jogáveis em separado.
3. **Salvamento na página atual:** o navegador pode bloquear ou apagar os dados. Testar na página real antes da Etapa 5; se não for confiável, usar um endereço próprio.
4. **Gestos no celular:** câmera, seleção e mover objeto disputam o mesmo dedo. Resolver primeiro na 2A.
5. **iPhone e aparelhos reais:** ainda não testados. Jogar em um ao fim de cada entrega.
