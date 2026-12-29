import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  // O jogo inteiro sai em um único index.html, fácil de abrir e publicar.
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 3000 },
  test: { include: ['testes/**/*.test.ts'] },
});
