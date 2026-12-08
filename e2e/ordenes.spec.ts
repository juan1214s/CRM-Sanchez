import { APIRequestContext } from '@playwright/test';
import { acceptInvitation, callApi, expect, newAccount, openSection, test, uniqueEmail } from './support';

/** Crea un cliente y sus órdenes con la API key, como lo haría la tienda. */
async function seed(request: APIRequestContext, apiKey: string, firstName: string, lastName: string, orders: { id: string; status: string }[]) {
  const created = await callApi(request, '/api/customers', apiKey, {
    method: 'POST',
    data: { email: uniqueEmail(firstName.toLowerCase()), firstName, lastName },
  });
  expect(created.status()).toBe(201);
  const customer = await created.json();
  for (const o of orders) {
    const response = await callApi(request, '/api/orders', apiKey, {
      method: 'POST',
      data: {
        customerId: customer.id,
        externalId: o.id,
        status: o.status,
        currency: 'COP',
        items: [{ sku: 'SKU-1', productName: 'Producto', unitPrice: 50000, quantity: 1 }],
        tax: 0,
        shippingCost: 0,
        discountTotal: 0,
        total: 50000,
        placedAt: new Date().toISOString(),
      },
    });
    expect(response.status(), await response.text()).toBe(201);
  }
  return customer as { id: number; email: string };
}

test.describe('Órdenes', () => {
  test('filtra por estados, cliente y número, y los filtros sobreviven a una recarga', async ({ page, request }) => {
    const account = await newAccount(request);
    await seed(request, account.apiKey, 'Laura', 'Gómez', [
      { id: 'LG-1', status: 'paid' },
      { id: 'LG-2', status: 'pending' },
    ]);
    await seed(request, account.apiKey, 'Pedro', 'Ruiz', [{ id: 'PR-1', status: 'shipped' }]);
    await acceptInvitation(page, account.ownerInvitation.token);
    await openSection(page, 'Órdenes');

    const rows = page.getByRole('table').locator('tbody tr');
    await expect(rows).toHaveCount(3);
    // El nombre del cliente viene en la orden, con enlace a su ficha.
    await expect(rows.filter({ hasText: 'PR-1' }).getByRole('link', { name: 'Pedro Ruiz' })).toBeVisible();

    await page.getByRole('button', { name: 'Pagada' }).click();
    await page.getByRole('button', { name: 'Enviada' }).click();
    await expect(page).toHaveURL(/status=paid(%2C|,)shipped/);
    await expect(rows).toHaveCount(2);

    await page.getByLabel('Buscar órdenes por id del cliente, email o apellido').fill('gómez');
    await expect(page).toHaveURL(/q=g/);
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('LG-1');

    await page.reload();
    await expect(page.getByLabel('Buscar órdenes por id del cliente, email o apellido')).toHaveValue('gómez');
    await expect(page.getByRole('button', { name: 'Pagada' })).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toHaveCount(1);

    await page.getByRole('button', { name: 'Todas' }).click();
    await page.getByRole('button', { name: /Más filtros/ }).click();
    await page.getByLabel('Número de orden').fill('LG-2');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('LG-2');
    await expect(page.getByRole('button', { name: /Más filtros/ })).toContainText('1');

    await page.getByLabel('Rango de fechas').selectOption('today');
    await expect(page).toHaveURL(/range=today/);
    await expect(rows).toHaveCount(1);
  });

  test('las órdenes de un cliente borrado siguen apareciendo, marcadas y sin enlace', async ({ page, request }) => {
    const account = await newAccount(request);
    const customer = await seed(request, account.apiKey, 'Marta', 'Díaz', [{ id: 'MD-1', status: 'delivered' }]);
    expect((await callApi(request, `/api/customers/${customer.id}`, account.apiKey, { method: 'DELETE' })).status()).toBe(204);
    await acceptInvitation(page, account.ownerInvitation.token);
    await openSection(page, 'Órdenes');

    const row = page.getByRole('table').locator('tbody tr').filter({ hasText: 'MD-1' });
    await expect(row).toContainText('Marta Díaz');
    await expect(row).toContainText('(eliminado)');
    await expect(row.getByRole('link', { name: 'Marta Díaz' })).toHaveCount(0);
  });
});
