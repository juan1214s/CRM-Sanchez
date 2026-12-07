/**
 * Antes de correr nada, comprueba que la API de pruebas está arriba y que la clave de
 * administración sirve. Sin esto, cada prueba fallaría con un error confuso de red.
 */
export default async function globalSetup(): Promise<void> {
  const api = process.env.CRM_API_URL;
  const adminKey = process.env.CRM_ADMIN_KEY;
  if (!api || !adminKey) {
    throw new Error('Faltan CRM_API_URL y CRM_ADMIN_KEY. Ver e2e/README.md.');
  }
  if (/:5207\b/.test(api)) {
    throw new Error('CRM_API_URL apunta a la API de trabajo (:5207). Usa una API contra una base de pruebas (e2e/README.md).');
  }

  let status: number;
  try {
    status = (await fetch(`${api}/api/me`)).status;
  } catch {
    throw new Error(`No hay API en ${api}. Levántala antes de las pruebas (e2e/README.md).`);
  }
  if (status !== 401) throw new Error(`La API en ${api} respondió ${status} a /api/me sin credenciales; se esperaba 401.`);

  // Una petición inválida con la clave buena responde 400; con una clave mala, 401.
  const probe = await fetch(`${api}/admin/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
    body: '{}',
  });
  if (probe.status === 401) throw new Error('CRM_ADMIN_KEY no coincide con Admin:Key de la API de pruebas.');
}
