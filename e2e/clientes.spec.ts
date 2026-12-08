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

    await page.getByLabel('Buscar clientes por nombre, email o id').fill('Beatriz');
    await expect(page).toHaveURL(/text=Beatriz/);
    await page.reload();

    await expect(page.getByLabel('Buscar clientes por nombre, email o id')).toHaveValue('Beatriz');
    await expect(page.getByRole('link', { name: /^Beatriz / })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Ana / })).toHaveCount(0);
  });

  test('filtra por id, consentimiento, gasto y última compra', async ({ page, request }) => {
    const account = await newAccount(request);
    const create = async (firstName: string, lastName: string) => {
      const response = await callApi(request, '/api/customers', account.apiKey, {
        method: 'POST',
        data: { email: uniqueEmail(firstName.toLowerCase()), firstName, lastName },
      });
      return (await response.json()).id as number;
    };
    const ana = await create('Ana', 'Gómez');
    await create('Luis', 'Pérez');
    await create('Marta', 'Ruiz');
    await callApi(request, `/api/customers/${ana}/consent`, account.apiKey, { method: 'PUT', data: { marketingConsent: true } });
    const order = await callApi(request, '/api/orders', account.apiKey, {
      method: 'POST',
      data: {
        customerId: ana, externalId: 'AG-1', status: 'paid', currency: 'COP',
        items: [{ sku: 'SKU-1', productName: 'Producto', unitPrice: 300000, quantity: 1 }],
        tax: 0, shippingCost: 0, discountTotal: 0, total: 300000, placedAt: new Date().toISOString(),
      },
    });
    expect(order.status(), await order.text()).toBe(201);
    await acceptInvitation(page, account.ownerInvitation.token);
    const cards = page.getByRole('link', { name: /^(Ana|Luis|Marta) / });
    await expect(cards).toHaveCount(3);

    // Solo dígitos: busca por id.
    await page.getByLabel('Buscar clientes por nombre, email o id').fill(String(ana));
    await expect(cards).toHaveCount(1);
    await expect(page.getByRole('link', { name: /^Ana / })).toBeVisible();
    await page.getByLabel('Buscar clientes por nombre, email o id').fill('');
    await expect(cards).toHaveCount(3);

    await page.getByRole('button', { name: /Más filtros/ }).click();
    await page.getByLabel('Marketing').selectOption('no');
    await page.getByLabel('Gasto máximo').fill('100000');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page).toHaveURL(/consent=no/);
    await expect(cards).toHaveCount(2);

    await page.getByRole('button', { name: 'Quitar filtros' }).click();
    await page.getByLabel('Fecha a filtrar').selectOption('lastOrder');
    await page.getByLabel('Rango de fechas').selectOption('today');
    await expect(page).toHaveURL(/dateField=lastOrder/);
    await expect(cards).toHaveCount(1);
    await expect(page.getByRole('link', { name: /^Ana / })).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Fecha a filtrar')).toHaveValue('lastOrder');
    await expect(cards).toHaveCount(1);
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
