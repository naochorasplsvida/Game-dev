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

## A confirmar com o dono do projeto

Itens do GDD que não aparecem nas etapas, com a proposta de onde encaixar:

- **"Andar até" com A\*:** Etapa 2, quando existirem móveis para contornar.
- **Menu principal e Configurações:** Etapa 5, junto com os salvamentos. Falta definir o que haverá em Configurações.
- **Kit na Etapa 2:** a loja só chega na Etapa 3, então o primeiro kit precisa já estar na garagem para testar a construção.
- **Reposição do estoque:** depende do relógio de semanas da Etapa 4. Proposta: criar o relógio na Etapa 3 e o calendário visível na 4.
- **Fonte de renda:** o GDD ainda não tem uma. Quem compra o kit de R$ 300 fica com R$ 700, não consegue quitar os R$ 1.000 e vai à falência.
