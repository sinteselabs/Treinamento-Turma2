import { defineConfig } from 'vite'

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  // 05-03: e2e/ é do Playwright (npm run e2e), não do Vitest.
  test: { exclude: ['e2e/**', 'node_modules/**', 'dist/**'] },
})
