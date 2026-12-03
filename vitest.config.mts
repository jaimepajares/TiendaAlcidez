import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['node_modules', 'dist'],
    // Las suites de integración comparten una única base PostgreSQL y aplican
    // migraciones/truncados; correr archivos en paralelo las pisaría.
    fileParallelism: false,
  },
});
