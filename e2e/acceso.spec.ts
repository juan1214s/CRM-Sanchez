import { acceptInvitation, expect, logout, newAccount, PASSWORD, test } from './support';

test.describe('Acceso', () => {
  test('la invitación fija la contraseña, abre la sesión y borra el token de la barra', async ({ page, request }) => {
    const account = await newAccount(request);

    await acceptInvitation(page, account.ownerInvitation.token);

    expect(new URL(page.url()).hash).toBe('');
    await expect(page.getByRole('heading', { name: 'Clientes' })).toBeVisible();
    // La sesión es la cookie: recargar no la pierde.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Clientes' })).toBeVisible();
  });

  test('la cookie de sesión no es legible desde JavaScript', async ({ page, request, context }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);

    const cookie = (await context.cookies()).find((c) => c.name === 'crm_session');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Strict');
    expect(await page.evaluate(() => document.cookie)).not.toContain('crm_session');
  });

  test('un enlace de invitación usado no sirve dos veces', async ({ page, request, browser }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);

    const other = await browser.newPage();
    await other.goto(`/invitacion#${account.ownerInvitation.token}`);
    await other.getByLabel('Contraseña nueva').fill(PASSWORD);
    await other.getByRole('button', { name: 'Crear contraseña y entrar' }).click();
    await expect(other.getByRole('alert')).toBeVisible();
    await expect(other).toHaveURL(/\/invitacion/);
    await other.close();
  });

  test('sin sesión lleva al login y, al entrar, vuelve a la página pedida', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);
    await logout(page);

    await page.goto('/tareas');
    await expect(page).toHaveURL(/\/login\?returnUrl=%2Ftareas/);
    await page.getByLabel('Email').fill(account.ownerInvitation.email);
    await page.getByLabel('Contraseña').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page).toHaveURL(/\/tareas$/);
  });

  test('una contraseña equivocada muestra el mensaje genérico y vacía el campo', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);
    await logout(page);

    await page.getByLabel('Email').fill(account.ownerInvitation.email);
    await page.getByLabel('Contraseña').fill('no es la contraseña');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByRole('alert')).toContainText('Email o contraseña incorrectos.');
    await expect(page.getByLabel('Contraseña')).toHaveValue('');
  });

  test('un returnUrl hacia otro sitio se ignora', async ({ page, request }) => {
    const account = await newAccount(request);
    await acceptInvitation(page, account.ownerInvitation.token);
    await logout(page);

    await page.goto('/login?returnUrl=https%3A%2F%2Fsitio-falso.example');
    await page.getByLabel('Email').fill(account.ownerInvitation.email);
    await page.getByLabel('Contraseña').fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page).toHaveURL(/localhost:\d+\/clientes$/);
  });
});
