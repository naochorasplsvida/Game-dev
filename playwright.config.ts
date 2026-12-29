import { defineConfig, devices } from '@playwright/test';

const PORTA = 5188;

export default defineConfig({
  testDir: 'testes/navegador',
  timeout: 30_000,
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
    { name: 'celular', use: { ...devices['Pixel 7'] }, testIgnore: /teclado/ },
    { name: 'celular-deitado', use: { ...devices['Pixel 7 landscape'] }, testIgnore: /teclado/ },
  ],
});
