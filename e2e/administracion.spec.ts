import { acceptInvitation, callApi, expect, fillField, newAccount, openSection, test, uniqueEmail } from './support';

test.describe('Administración', () => {
  test('una API key creada en el dashboard abre la API, no gestiona webhooks y deja de servir al revocarla', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);

    await openSection(page, 'API keys');
    await fillField(page, 'Nombre', 'Tienda en línea');
    await page.getByRole('button', { name: 'Crear key' }).click();
    const key = await page.locator('app-one-time-secret input').inputValue();
    expect(key).toMatch(/^crm_/);

    expect((await callApi(request, '/api/me', key)).status()).toBe(200);
    // Una key, aunque sea de lectura y escritura, no puede suscribir una URL propia.
    const subscribe = await callApi(request, '/api/webhooks/subscriptions', key, {
      method: 'POST',
      data: { url: 'https://atacante.example/x', eventTypes: ['*'] },
    });
    expect(subscribe.status()).toBe(403);

    // Al cerrar el aviso, la key desaparece de la pantalla: la lista solo conoce el prefijo.
    await page.getByRole('button', { name: 'Ya lo guardé' }).click();
    await expect(page.getByText(key)).toHaveCount(0);
    await expect(page.getByRole('row').filter({ hasText: 'Tienda en línea' })).toContainText(`${key.slice(0, 12)}…`);

    await page.getByRole('row').filter({ hasText: 'Tienda en línea' }).getByRole('button', { name: 'Revocar' }).click();
    await page.getByRole('button', { name: 'Sí, revocar' }).click();
    await expect(page.getByRole('row').filter({ hasText: 'Tienda en línea' })).toContainText('Revocada');

    expect((await callApi(request, '/api/me', key)).status()).toBe(401);
  });

  test('una key de solo lectura consulta pero no escribe', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);

    await openSection(page, 'API keys');
    await fillField(page, 'Nombre', 'Reportes');
    await page.getByLabel('Solo lectura').check();
    await page.getByRole('button', { name: 'Crear key' }).click();
    const key = await page.locator('app-one-time-secret input').inputValue();

    expect((await callApi(request, '/api/customers', key)).status()).toBe(200);
    const write = await callApi(request, '/api/customers', key, { method: 'POST', data: { email: uniqueEmail('ro') } });
    expect(write.status()).toBe(403);
  });

  test('un webhook creado en el dashboard registra entregas de lo que hace la tienda', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);

    await openSection(page, 'Webhooks');
    await page.getByRole('button', { name: 'Nueva suscripción' }).click();
    await page.getByLabel('URL que recibe los avisos').fill('http://tienda.example/hooks');
    await page.getByLabel('Todos, incluidos los que se agreguen después').check();
    await page.getByRole('button', { name: 'Crear suscripción' }).click();
    await expect(page.getByRole('alert')).toContainText('https://');

    await page.getByLabel('URL que recibe los avisos').fill('https://tienda.example/hooks');
    await page.getByRole('button', { name: 'Crear suscripción' }).click();
    await expect(page.locator('app-one-time-secret input')).toHaveValue(/^whsec_/);

    // La tienda crea un cliente con la key inicial; eso encola una entrega.
    await callApi(request, '/api/customers', account.apiKey, { method: 'POST', data: { email: uniqueEmail('tienda') } });
    await page.getByRole('button', { name: 'Actualizar' }).click();

    const row = page.getByRole('row').filter({ hasText: 'customer.created' });
    await expect(row).toContainText('https://tienda.example/hooks');
    await expect(row).toContainText('Pendiente');
  });
});
