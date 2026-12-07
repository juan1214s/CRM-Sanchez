import { documentedHeaders } from '../scripts/documented-headers.cjs';
import { acceptInvitation, expect, newAccount, test } from './support';

// El vigilante de consola de `support.ts` ya hace fallar cualquier prueba con una violación de
// CSP. Estas pruebas comprueban además que la política se está aplicando de verdad: sin eso, que
// no haya violaciones no probaría nada.
test.describe('Política de seguridad (CSP) del build de producción', () => {
  test('index.html sale con los encabezados documentados', async ({ request }) => {
    const expected: Record<string, string> = documentedHeaders();
    const response = await request.get('/clientes');

    expect(response.status()).toBe(200);
    for (const [name, value] of Object.entries(expected)) {
      expect(response.headers()[name.toLowerCase()], name).toBe(value);
    }
    expect(response.headers()['cache-control']).toBe('no-cache');
  });

  test('la CSP bloquea un script inyectado en la página', async ({ page, request, consoleGuard }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);
    // La violación es lo que se quiere provocar: solo esa se tolera.
    // Chrome lo redacta distinto según la versión ("Refused to execute…" o "Executing inline
    // script violates…"); lo estable es la directiva.
    consoleGuard.allow(/inline script.*Content Security Policy directive 'script-src 'self''|Content Security Policy directive 'script-src 'self''.*inline/);
    const violations: string[] = [];
    page.on('console', (m) => {
      if (m.text().includes('Content Security Policy')) violations.push(m.text());
    });

    // Simula lo que haría un XSS: agregar un <script> inline al documento.
    await page.evaluate(() => {
      const script = document.createElement('script');
      script.textContent = 'window.__inyectado = true';
      document.body.appendChild(script);
    });

    expect(await page.evaluate(() => (window as unknown as { __inyectado?: boolean }).__inyectado)).toBeUndefined();
    await expect.poll(() => violations.length).toBeGreaterThan(0);
  });

  test('las pantallas principales se pintan sin violaciones de CSP', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);

    for (const [path, heading] of [
      ['/clientes', 'Clientes'],
      ['/clientes/nuevo', 'Nuevo cliente'],
      ['/tareas', 'Tareas'],
      ['/ordenes', 'Órdenes'],
      ['/webhooks', 'Webhooks'],
      ['/equipo', 'Equipo'],
      ['/claves-api', 'API keys'],
      ['/mi-cuenta', 'Mi cuenta'],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
    // Las fuentes propias cargaron (font-src 'self').
    expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
  });
});
