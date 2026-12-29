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
| 2. Interação e construção | Modo de construção, seleção, HUD contextual, grade, posicionamento, validade, rotação, reposicionamento, colisão com objetos | A fazer |
| 3. Economia e loja | R$ 1.000 do empréstimo, loja, kit básico, confirmação, saldo, estoque e reposição | A fazer |
| 4. Calendário e finanças | Semanas de 5 minutos, notificações, pausa, pagamentos, multa, prazo extra, falência | A fazer |
| 5. Salvamento | Automático, manual, três espaços, criar, carregar, excluir, renomear | A fazer |
| 6. Integração e otimização | Verificação geral em computador e celular, correções | A fazer |

## Decisões da Etapa 1

- **Tecnologia:** Phaser 4.3, TypeScript e Vite. Roda no navegador do computador e do celular, sem instalação.
- **Garagem:** 16 × 10 células de 32 px. Desenho, colisão e limites da câmera derivam do tamanho, então ampliar é mudar dois números em `src/regras/garagem.ts`.
- **Colisão própria:** só a área dos pés colide. As mesmas regras servirão para validar posições na Etapa 2.
- **Câmera:** independente do personagem, como no GDD. Botão esquerdo ou do meio arrasta; o direito fica livre para "cancelar".
- **HUD:** em HTML, com estilo moderno. Loja, construção e semana só aparecem quando funcionarem.

## Revisão do plano (proposta, aguardando aprovação)

Feita com os agentes `game-designer` e `tecnico` antes da Etapa 2. As 6 etapas continuam; nada abaixo altera o `docs/GDD.md` até ser aprovado.

### Decisões do dono

| # | Pergunta | Recomendação | Necessária antes da |
|---|---|---|---|
| D1 | De onde vem o dinheiro? O GDD não define, e quem compra o kit não consegue pagar a dívida | Encomendas feitas no computador, com escolha entre serviço curto e longo, mais um bico que paga pouco e não exige computador | Etapa 3 |
| D2 | Como usar o computador? No GDD, "Interagir" só existe na construção, que pausa o tempo | Usar fora da construção, chegando perto dele. "Interagir" só aparece quando tiver função | Etapa 2 |
| D3 | O que adiar? | Filtros da loja (há um só produto) e posicionamento fora da grade | Etapa 2 |
| D4 | O que ocorre ao quitar e ao falir? | Quitar: aviso de conquista e partida livre. Falir: resumo e partida encerrada, sem retorno | Etapa 4 |
| D5 | A primeira versão será uma base ou já será divulgada? | Base. "Criar o próprio jogo" entra no GDD como próximo grande objetivo | Etapa 5 |

### Regras que faltam no GDD

| Etapa | Situação | Regra proposta |
|---|---|---|
| 2 | Tamanho do kit | 3 × 2 células, com quatro rotações |
| 2 | "Controles visuais" para mover | Arrastar o objeto; botões de girar, confirmar e cancelar |
| 2 | "Área inacessível" | Inválido se o personagem não alcançar a frente do kit ou se o objeto isolar parte da garagem |
| 2 | Personagem durante a construção | Fica parado; a câmera continua livre |
| 2 | Não há loja para obter o kit | Um kit provisório na garagem, removido na Etapa 3 |
| 3 | Cancelar a primeira colocação de um kit pago | Devolve o dinheiro e a unidade ao estoque. Fechar o jogo no meio também desfaz a compra |
| 3 | Reposição do estoque e pausa | Contagem própria, que para nas mesmas pausas da semana |
| 3 | Segundo kit não tem utilidade | A loja avisa |
| 4 | Onde pagar a dívida | Tocar no dinheiro abre "Finanças". Dívida e prazo ficam visíveis |
| 4 | Pausa nas outras janelas | Toda janela que cobre a garagem pausa; avisos não. Pausa também em segundo plano |
| 4 | Momento do vencimento | Multa ao terminar a semana 12 e falência ao terminar a 15, com aviso antes |
| 5 | Onde salvar e sair | Um botão de menu. Manual e automático gravam no mesmo espaço |
| 5 | Salvamento após a falência | Fica marcado como "Falida" e "Continuar" o ignora |
| 5 | Conteúdo de Configurações | Só opções com efeito real, como tamanho da interface e menos animações |

Podem esperar: vender ou remover objetos, som e música, acelerar o tempo enquanto se trabalha.

### Etapas revisadas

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

Pronto quando: a partida começa sem kit, com R$ 1.000 e dívida de R$ 1.000; só a confirmação desconta R$ 300, uma vez, mesmo com toque duplo; compra sem saldo ou estoque é bloqueada com o motivo; o tempo para na loja e na construção e continua do mesmo ponto; o estoque volta a 5 após 7 semanas.

**Etapa 4A. Calendário e dívida**
1. Semana na HUD, avisos (incluindo o do empréstimo) e tela de finanças (`ui-ux`)
2. Corrigir as teclas WASD em campos de texto; calendário, pagamentos, multa, prazo extra, falência e nova partida (`programador`)

Pronto quando: a semana muda a cada 5 minutos sem travar os controles; pagamentos atualizam os valores e recusam excesso; a multa de 5% entra uma só vez; a falência nunca ocorre com a dívida quitada; "Nova partida" recomeça sem recarregar.

**Etapa 4B. Renda** (depende de D1)
1. Regras (`game-designer`), valores simulados (`balanceamento`), tela (`ui-ux`) e código (`programador`)

Pronto quando: dá para comprar o kit e quitar a dívida no prazo jogando bem, e falir jogando mal; nenhum serviço é sempre a melhor escolha.

**Etapa 5A. Salvamento automático de uma partida**
**Etapa 5B. Menu principal, três espaços, salvar, renomear, excluir e Configurações**

Pronto quando: reabrir restaura tudo o que o GDD lista na seção 15; um salvamento corrompido recupera a cópia anterior; com três partidas nada é sobrescrito; sem armazenamento disponível, o jogo funciona e avisa que não vai salvar.

**Etapa 6. Integração, testes e otimização**

Pronto quando: os 10 objetivos do GDD funcionam em sequência; foi jogado em computador, Android e iPhone reais; uma partida de 15 semanas (75 minutos) termina sem erro nem lentidão crescente.

### Riscos

1. **Tédio:** cada semana dura 5 minutos. Jogar a Etapa 4B cedo e ajustar.
2. **Salvamento na página atual:** o navegador pode bloquear ou apagar os dados. Testar na página real antes da Etapa 5; se não for confiável, usar um endereço próprio.
3. **Gestos no celular:** câmera, seleção e mover objeto disputam o mesmo dedo. Resolver primeiro na 2A.
4. **iPhone e aparelhos reais:** ainda não testados. Jogar em um ao fim de cada entrega.
