# Pruebas de punta a punta (Playwright)

Prueban el dashboard como lo usa una persona: el **build de producción**, con los **encabezados de seguridad de producción** (CSP incluida), contra una **API de verdad**. Las pruebas unitarias (`npm run test:ci`) usan una API falsa; estas comprueban que front y API encajan.

## Qué cubren

| Archivo | Qué comprueba |
|---|---|
| `acceso.spec.ts` | La invitación fija la contraseña, abre la sesión y borra el token de la barra. La cookie es `HttpOnly` y `SameSite=Strict`. Un enlace usado no sirve dos veces. Sin sesión se va al login y se vuelve a la página pedida. Contraseña equivocada: mensaje genérico y campo vacío. Un `returnUrl` hacia otro sitio se ignora. |
| `clientes.spec.ts` | Alta con origen y consentimiento, etiqueta y nota que aparecen en la línea de tiempo. La búsqueda vive en la URL. Filtros por id, consentimiento, gasto máximo y última compra, que sobreviven a una recarga. Un nombre con HTML se muestra como texto y no ejecuta nada. Un cliente de otra empresa se ve como inexistente. |
| `roles.spec.ts` | Un member invitado desde Equipo no ve ni abre API keys, Equipo ni Webhooks, y la API le responde 403. Desactivar a alguien lo saca en su siguiente petición. |
| `administracion.spec.ts` | Una API key creada en el dashboard abre la API, no puede gestionar webhooks, no vuelve a mostrarse y deja de servir al revocarla. Una key de solo lectura no escribe. Un webhook rechaza `http://`, muestra su secreto y registra la entrega de un cliente nuevo. |
| `ordenes.spec.ts` | Filtrar por varios estados, por la búsqueda rápida, por número de orden y por rango de fechas; los filtros quedan en la URL y sobreviven a una recarga. Las órdenes de un cliente borrado siguen apareciendo, marcadas y sin enlace. |
| `csp.spec.ts` | `index.html` sale con los encabezados de `docs/seguridad.md`. La CSP bloquea un script inyectado. Todas las pantallas se pintan sin violaciones de CSP y con las fuentes propias. |

Además, **cualquier** error de consola o excepción de la página hace fallar la prueba en curso (`consoleGuard` en `support.ts`). Así una violación de CSP o un error de Angular no pasan desapercibidos aunque la prueba no los busque.

## Cómo correrlas

Necesitan una API aparte, contra una **base de datos de pruebas**: cada prueba crea su propia empresa con `POST /admin/accounts`, y no deben llenar de empresas de prueba la base de trabajo. Por eso la configuración se niega a correr contra la API del puerto 5207.

1. Crea la base de pruebas y carga el esquema del backend (una sola vez; repítelo para empezar de cero):

   ```bash
   docker exec mi-postgres-local psql -U admin -d postgres -c "DROP DATABASE IF EXISTS crm_e2e" -c "CREATE DATABASE crm_e2e"
   docker exec -i mi-postgres-local psql -U admin -d crm_e2e -v ON_ERROR_STOP=1 < db/crm.sql   # desde el repo del backend
   ```

2. Levanta la API del backend contra esa base, en otro puerto y con una clave de administración solo para pruebas. Desde el repo del backend:

   ```bash
   ConnectionStrings__Crm="Host=localhost;Port=5432;Database=crm_e2e;Username=admin;Password=<tu contraseña>" \
   Admin__Key="e2e-admin-key" ASPNETCORE_ENVIRONMENT=Development \
   dotnet run --project src/Crm.Api --no-launch-profile --urls http://localhost:5307
   ```

3. Corre las pruebas (construye el front y lo sirve en el puerto 4400):

   ```bash
   CRM_API_URL=http://localhost:5307 CRM_ADMIN_KEY=e2e-admin-key npm run e2e
   ```

   Si algo falla, `npx playwright show-report` abre el informe con capturas y la traza de cada prueba fallida.

Antes de empezar, `global-setup.ts` comprueba que la API responde y que la clave de administración sirve, para que un error de configuración no se vea como 18 pruebas rotas.

## Cómo está armado

- **`scripts/serve-prod.mjs`** sirve `dist/` como lo hará CloudFront: `index.html` para cualquier ruta que no sea un archivo, `/api` y `/auth` reenviados a la API en el mismo origen, y los encabezados de seguridad.
- **`scripts/documented-headers.cjs`** lee esos encabezados del bloque de `docs/seguridad.md`. El servidor los aplica y `csp.spec.ts` comprueba que salen. La documentación es la única fuente: si alguien cambia la CSP ahí, las pruebas la estrenan.
- **`support.ts`** tiene los pasos comunes (crear empresa, aceptar invitación, abrir una sección, cerrar sesión) y el vigilante de consola.
- Cada prueba crea su propia empresa: no dependen del orden ni de datos previos y corren en paralelo.

## Reglas al escribir pruebas nuevas

- Selectores por rol y nombre accesible (`getByRole`, `getByLabel`), como los usaría un lector de pantalla. Si no se puede seleccionar algo así, probablemente falte una etiqueta.
- Esperar a lo que vería la persona (la URL, el título, la fila) antes del paso siguiente. Las dos intermitencias que hubo al escribir la suite venían de no esperar: enviar un formulario cuando la pantalla todavía se armaba, e ir al login antes de que la API cerrara la sesión.
- Un error provocado a propósito se declara con `consoleGuard.allow(/patrón/)`; nunca se apaga el vigilante.
