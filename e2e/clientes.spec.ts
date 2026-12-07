import { acceptInvitation, callApi, expect, newAccount, test, uniqueEmail } from './support';

test.describe('Clientes', () => {
  test('alta con origen y consentimiento, etiqueta y nota que aparecen en la línea de tiempo', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);
    const email = uniqueEmail('laura');

    await page.getByRole('link', { name: 'Nuevo cliente' }).click();
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Nombre', { exact: true }).fill('Laura');
    await page.getByLabel('Apellido').fill('Gómez');
    await page.getByLabel('Clave 1').fill('utm_source');
    await page.getByLabel('Valor 1').fill('instagram');
    await page.getByLabel('Acepta recibir marketing').check();
    await page.getByRole('button', { name: 'Crear cliente' }).click();

    await expect(page).toHaveURL(/\/clientes\/\d+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laura Gómez');
    await expect(page.getByText('instagram')).toBeVisible();
    await expect(page.getByLabel('Acepta marketing')).toBeChecked();

    await page.getByRole('button', { name: '+ Etiqueta' }).click();
    await page.getByLabel('Nombre de la etiqueta').fill('VIP');
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
    // La API guarda las etiquetas en minúsculas.
    await expect(page.getByRole('button', { name: 'Quitar etiqueta vip' })).toBeVisible();

    await page.getByRole('tab', { name: 'Notas' }).click();
    await page.getByLabel('Nueva nota').fill('Prefiere que la llamen en la tarde.');
    await page.getByRole('button', { name: 'Agregar nota' }).click();
    await expect(page.getByText('Prefiere que la llamen en la tarde.')).toBeVisible();

    await page.getByRole('tab', { name: 'Línea de tiempo' }).click();
    const timeline = page.getByRole('tabpanel');
    await expect(timeline.getByText('Nota agregada')).toBeVisible();
    await expect(timeline.getByText('Etiqueta agregada')).toBeVisible();
    await expect(timeline.getByText('Cliente creado')).toBeVisible();
  });

  test('la búsqueda vive en la URL y sobrevive a una recarga', async ({ page, request }) => {
    const account = await newAccount(request);
    for (const name of ['Ana', 'Beatriz']) {
      await callApi(request, '/api/customers', account.apiKey, { method: 'POST', data: { email: uniqueEmail(name.toLowerCase()), firstName: name } });
    }
    await acceptInvitation(page, account.ownerInvitation.token);

    await page.getByLabel('Buscar clientes por nombre o email').fill('Beatriz');
    await expect(page).toHaveURL(/text=Beatriz/);
    await page.reload();

    await expect(page.getByLabel('Buscar clientes por nombre o email')).toHaveValue('Beatriz');
    await expect(page.getByRole('link', { name: /^Beatriz / })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Ana / })).toHaveCount(0);
  });

  test('un nombre con HTML se muestra como texto y no ejecuta nada', async ({ page, request }) => {
    const account = await newAccount(request);
    const created = await callApi(request, '/api/customers', account.apiKey, {
      method: 'POST',
      data: { email: uniqueEmail('xss'), firstName: '<img src=x onerror="window.__xss=1">' },
    });
    const { id } = await created.json();
    await acceptInvitation(page, account.ownerInvitation.token);

    await page.goto(`/clientes/${id}`);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('<img src=x onerror="window.__xss=1">');
    expect(await page.locator('h1 img').count()).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });

  test('un cliente de otra empresa se ve como inexistente', async ({ page, request }) => {
    const other = await newAccount(request, 'Otra empresa');
    const created = await callApi(request, '/api/customers', other.apiKey, { method: 'POST', data: { email: uniqueEmail('ajeno') } });
    const { id } = await created.json();
    const mine = await newAccount(request);
    await acceptInvitation(page, mine.ownerInvitation.token);

    await page.goto(`/clientes/${id}`);

    await expect(page.getByRole('heading', { name: 'Este cliente no existe' })).toBeVisible();
  });
});
