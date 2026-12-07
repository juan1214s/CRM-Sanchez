import { acceptInvitation, expect, fillField, navLabels, newAccount, openSection, PASSWORD, test, uniqueEmail } from './support';

test.describe('Roles', () => {
  test('un member invitado desde Equipo no ve ni abre las secciones de admin, y la API lo confirma', async ({ page, request, browser }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);
    expect(await navLabels(page)).toEqual(['Clientes', 'Tareas', 'Órdenes', 'Webhooks', 'Equipo', 'API keys']);

    // El admin invita a un member y copia el enlace.
    await openSection(page, 'Equipo');
    await fillField(page, 'Email', uniqueEmail('member'));
    await page.getByRole('button', { name: 'Invitar' }).click();
    const link = await page.locator('app-one-time-secret input').inputValue();
    expect(link).toMatch(/\/invitacion#inv_/);

    // El member entra en otro navegador, con su propia cookie.
    const memberContext = await browser.newContext();
    const member = await memberContext.newPage();
    await member.goto(link);
    await member.getByLabel('Contraseña nueva').fill(PASSWORD);
    await member.getByRole('button', { name: 'Crear contraseña y entrar' }).click();
    await expect(member).toHaveURL(/\/clientes$/);

    expect(await navLabels(member)).toEqual(['Clientes', 'Tareas', 'Órdenes']);
    for (const path of ['/claves-api', '/equipo', '/webhooks']) {
      await member.goto(path);
      await expect(member).toHaveURL(/\/clientes$/);
    }

    // Esconder las pantallas no basta: la API también dice que no.
    const statuses = await member.evaluate(async () =>
      Promise.all(['/api/api-keys', '/api/users', '/api/webhooks/subscriptions'].map(async (url) => (await fetch(url)).status)),
    );
    expect(statuses).toEqual([403, 403, 403]);

    // El admin ve al member en la lista, ya activo.
    await page.reload();
    await expect(page.getByRole('row').filter({ hasText: 'member-' })).toContainText('Activo');
    await memberContext.close();
  });

  test('desactivar a alguien lo saca en su siguiente petición', async ({ page, request, browser }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);
    await openSection(page, 'Equipo');
    const email = uniqueEmail('saliente');
    await fillField(page, 'Email', email);
    await page.getByRole('button', { name: 'Invitar' }).click();
    const link = await page.locator('app-one-time-secret input').inputValue();

    const memberContext = await browser.newContext();
    const member = await memberContext.newPage();
    await member.goto(link);
    await member.getByLabel('Contraseña nueva').fill(PASSWORD);
    await member.getByRole('button', { name: 'Crear contraseña y entrar' }).click();
    await expect(member).toHaveURL(/\/clientes$/);

    await page.reload();
    await page.getByRole('row').filter({ hasText: email }).getByRole('button', { name: 'Desactivar' }).click();
    await expect(page.getByRole('row').filter({ hasText: email })).toContainText('Desactivado');

    await member.getByRole('link', { name: 'Tareas' }).click();
    await expect(member).toHaveURL(/\/login\?.*expirada=1/);
    await memberContext.close();
  });
});
