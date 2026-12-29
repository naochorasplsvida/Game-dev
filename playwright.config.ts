import { defineConfig, devices } from '@playwright/test';

const PORTA = 5188;

/**
 * Escala dos celulares. A real (2,625) desenha três vezes mais pixels, sem placa
 * de vídeo, e só deixaria a suíte lenta. Diferente de 1, ainda acusa erros de
 * conversão entre pixels da tela e do jogo; `toque` e `gestos` usam a real.
 */
const deviceScaleFactor = 1.5;

export default defineConfig({
  testDir: 'testes/navegador',
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  use: { baseURL: `http://localhost:${PORTA}` },
  webServer: {
    command: `npx vite --port ${PORTA} --strictPort --bypass-lock`,
    port: PORTA,
    reuseExistingServer: true,
  },
  projects: [
    { name: 'computador', use: { viewport: { width: 1366, height: 650 } }, testIgnore: /toque/ },
    { name: 'celular', use: { ...devices['Pixel 7'], deviceScaleFactor }, testIgnore: /teclado/ },
    { name: 'celular-deitado', use: { ...devices['Pixel 7 landscape'], deviceScaleFactor }, testIgnore: /teclado/ },
  ],
});
