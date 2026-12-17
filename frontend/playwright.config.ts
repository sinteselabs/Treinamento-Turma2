import { defineConfig, devices } from '@playwright/test'

// 05-03 · T-015/T-016: base ponta a ponta sem segredos. O site é compilado contra
// um Supabase falso (host reservado .test, interceptado em e2e/fake-supabase.ts);
// nenhuma chamada sai da máquina e nenhuma conta real é usada (D-010).
export const FAKE_SUPABASE_URL = 'http://e2e.supabase.test'
const PORT = 4173

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  // T-016: celular (360 px) e computador; demais navegadores ficam para a 05-01.
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-360', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 } } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_SUPABASE_URL: FAKE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY: 'e2e-public-key-not-a-secret' },
  },
})
