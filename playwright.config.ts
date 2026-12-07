import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de punta a punta contra el build de producción y una API de verdad.
 *
 * - El front es el build de producción servido por scripts/serve-prod.mjs, con los encabezados
 *   de seguridad de docs/seguridad.md (CSP incluida). Una violación de CSP hace fallar la prueba.
 * - La API la levanta quien corre las pruebas, contra una base aparte (nunca la de trabajo):
 *   CRM_API_URL apunta a ella y CRM_ADMIN_KEY es su Admin:Key. Pasos en e2e/README.md.
 *
 * Cada prueba crea su propia empresa con POST /admin/accounts: no dependen del orden ni de datos
 * previos, y se pueden correr en paralelo.
 */
const port = Number(process.env.E2E_PORT ?? 4400);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node scripts/serve-prod.mjs',
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(port), CRM_API_URL: process.env.CRM_API_URL ?? '' },
  },
});
