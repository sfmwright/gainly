import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, 'e2e/**'],
    coverage: {
      provider: 'v8',
      include: ['practice.js', 'assets/**/*.js'],
      reporter: ['text-summary', ['json', {file: 'unit.json'}]]
    }
  }
});
