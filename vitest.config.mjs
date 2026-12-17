import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['practice.js', 'assets/**/*.js'],
      reporter: ['text', 'html', 'json-summary']
    }
  }
});
