# Game Dev Simulator

Phaser 4.3 + TypeScript + Vite. Comandos e pastas estão no `README.md`.

- `docs/GDD.md` define as regras do jogo. `docs/PLANO.md` define as etapas, as decisões e o que está pendente. Leia os dois antes de implementar.
- Trabalhe em uma etapa por vez. Não antecipe a próxima nem crie botões ou telas sem função.
- Regras ficam em `src/regras`, sem importar o Phaser, com testes. Dinheiro é sempre em centavos inteiros.
- Teste no computador e no celular: `npm test`, `npm run build` e `npm run test:navegador`.
- Textos, nomes e comentários em português.
- Ao concluir uma etapa, entregue o relatório descrito em `docs/PLANO.md`.

## Forma de trabalho

O dono passa ideias, pedidos e alterações para a sessão principal, que é a organizadora: distribui aos agentes de `.claude/agents` necessários, confere e integra o que eles entregam, e relata ao dono o que cada um fez ou disse. Decisões sobre o que o jogo é ficam com o dono; na dúvida, pergunte, uma pergunta por vez.

Quem já é um agente da equipe faz a própria tarefa, sem redistribuir, e não faz commit; a sessão principal cuida disso.
