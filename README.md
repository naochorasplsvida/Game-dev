# Game Dev Simulator

Simulador em pixel art sobre criar jogos em uma garagem, para navegador no computador e no celular.

**Estado:** Etapas 1 a 3 e a parte 4A concluídas (garagem, personagem, câmera, HUD básica, modo de construção, "Andar até", loja, estoque, relógio de jogo, menu geral, semanas, avisos, dívida, multa e falência). Ainda não há como ganhar dinheiro; isso chega na 4B. Veja `docs/PLANO.md`.

## Rodar

Precisa de Node.js 22 ou mais novo.

```bash
npm install
npm run dev              # abre em http://localhost:5173 e atualiza ao salvar
npm run build            # gera dist/index.html, um arquivo único que roda sozinho
npm test                 # regras do jogo
npm run test:navegador   # joga no Chromium, em tamanhos de computador e celular
npm run arte             # refaz a pixel art (precisa de Python com Pillow)
```

Na primeira vez, `test:navegador` pode pedir `npx playwright install chromium`.

## Organização

| Pasta | Conteúdo |
|---|---|
| `src/regras` | Regras puras, sem engine: movimento, colisão, câmera, garagem, partida |
| `src/garagem` | Cena do Phaser, desenho da garagem e personagem |
| `src/entrada` | Teclado, joystick e controle da câmera |
| `src/hud` | Interface em HTML e CSS |
| `src/assets` | Imagens geradas por `ferramentas/gerar_arte.py`; não edite à mão |
| `testes` | Testes das regras; os de navegador ficam em `testes/navegador` |
| `docs` | `GDD.md` (o que o jogo é) e `PLANO.md` (etapas e decisões), `BALANCEAMENTO.md` (valores da Etapa 4B) |
