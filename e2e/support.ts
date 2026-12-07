import { APIRequestContext, expect, Page, test as base } from '@playwright/test';

export const PASSWORD = 'una frase larga para pruebas';

const API = process.env.CRM_API_URL ?? '';
const ADMIN_KEY = process.env.CRM_ADMIN_KEY ?? '';

export interface NewAccount {
  accountId: number;
  name: string;
  apiKey: string;
  ownerInvitation: { userId: number; email: string; token: string };
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@e2e.test`;
}

/** Crea una empresa nueva en la API de pruebas, con su primer admin invitado. */
export async function newAccount(request: APIRequestContext, name = 'Tienda E2E'): Promise<NewAccount> {
  const response = await request.post(`${API}/admin/accounts`, {
    headers: { 'X-Admin-Key': ADMIN_KEY },
    data: { name, currency: 'COP', ownerEmail: uniqueEmail('admin') },
  });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
}

/** Llama a la API directamente, como lo haría una integración con su API key. */
export function callApi(request: APIRequestContext, path: string, apiKey: string, init: { method?: string; data?: unknown } = {}) {
  return request.fetch(`${API}${path}`, { method: init.method ?? 'GET', data: init.data, headers: { 'X-Api-Key': apiKey } });
}

/** Abre el enlace de invitación, fija la contraseña y espera llegar a Clientes. */
export async function acceptInvitation(page: Page, token: string): Promise<void> {
  await page.goto(`/invitacion#${token}`);
  await page.getByLabel('Contraseña nueva').fill(PASSWORD);
  await page.getByRole('button', { name: 'Crear contraseña y entrar' }).click();
  await expect(page).toHaveURL(/\/clientes$/);
}

/**
 * Abre una sección desde la barra y espera a que termine de cargar (título y, si tiene, su
 * tabla). Llenar un formulario mientras la pantalla todavía se está armando dejó una vez el campo
 * vacío al enviar; una persona tampoco escribe antes de ver la pantalla.
 */
export async function openSection(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation', { name: /principal/i }).getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

/** Llena un campo y comprueba que el valor quedó, antes de enviar. */
export async function fillField(page: Page, label: string, value: string): Promise<void> {
  const field = page.getByLabel(label, { exact: true });
  await field.fill(value);
  await expect(field).toHaveValue(value);
}

/** Cierra la sesión desde Mi cuenta y espera a que la API la haya cerrado (la app va al login). */
export async function logout(page: Page): Promise<void> {
  await page.goto('/mi-cuenta');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login/);
}

/** Lo que la persona ve en la barra de navegación principal. */
export async function navLabels(page: Page): Promise<string[]> {
  const nav = page.getByRole('navigation', { name: /principal/i });
  return (await nav.getByRole('link').allInnerTexts()).map((t) => t.trim());
}

/**
 * `test` con un vigilante: cualquier error de consola o excepción de la página hace fallar la
 * prueba. Ahí aparecen las violaciones de CSP ("Refused to load…", "Refused to apply inline
 * style…") y los errores de Angular que una prueba de flujo no notaría.
 *
 * Los 4xx que la propia prueba provoca a propósito (credenciales malas, un 403 de una ruta de
 * admin) se registran en consola como "Failed to load resource"; esos se toleran porque la
 * prueba ya comprueba la respuesta. Un 5xx nunca se tolera.
 *
 * Una prueba que provoca un error a propósito (por ejemplo, una violación de CSP) lo declara con
 * `consoleGuard.allow(/patrón/)`; cualquier otro error sigue haciendo fallar la prueba.
 */
export const test = base.extend<{ consoleGuard: { allow(pattern: RegExp): void } }>({
  consoleGuard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      const allowed: RegExp[] = [/Failed to load resource: the server responded with a status of 4\d\d/];
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const text = message.text();
        if (!allowed.some((pattern) => pattern.test(text))) problems.push(text);
      });
      page.on('pageerror', (error) => problems.push(error.message));
      await use({ allow: (pattern) => allowed.push(pattern) });
      expect(problems, 'errores de consola o de CSP').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
