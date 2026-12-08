# CRM Sánchez

Dashboard web del [CRM multiempresa](https://github.com/juan1214s/CRM-multiempresa): la interfaz donde las personas de cada empresa entran con su email y contraseña para ver y trabajar sus clientes, tareas, órdenes, webhooks, equipo y API keys.

Igual que la API, es un proyecto de portafolio: cada decisión está explicada en el código (comentarios que dicen el porqué), en [`docs/decisiones.md`](docs/decisiones.md) y, para todo lo que toca seguridad, en [`docs/seguridad.md`](docs/seguridad.md).

## Qué tiene

- **Sesión por cookie HttpOnly.** El front nunca ve ni guarda un token: la cookie `crm_session` la pone la API y el navegador la envía sola. Al recargar se pregunta a `GET /api/me`.
- **Clientes.** Listado en tarjetas con búsqueda (también por id) y filtros que viven en la URL: fecha de alta, modificación o última compra, nombre, email, teléfono, etiqueta, tracking, consentimiento y rango de gasto; alta con origen y consentimiento, y una ficha con línea de tiempo, notas, órdenes, tareas, direcciones y etiquetas.
- **Tareas y órdenes.** Pendientes agrupadas por vencimiento, alta con buscador de cliente, listado de órdenes con búsqueda, varios estados, rango de fechas y filtros por número, pago y datos del cliente, y detalle con productos, totales y cambios de estado.
- **Administración.** Webhooks con su historial de entregas, equipo (invitar, roles, desactivar, restablecer acceso) y API keys. Los secretos se muestran una sola vez.
- **Roles.** Un `member` no ve Webhooks, Equipo ni API keys; un `admin` sí. La API vuelve a comprobarlo en cada petición.
- **Invitaciones por enlace.** El token viaja en el fragmento (`/invitacion#inv_…`), que el navegador nunca envía al servidor, y se borra de la barra de direcciones al leerlo.
- **Seguridad revisada en cada build.** CSP estricta sin estilos ni scripts inline, ESLint con reglas de seguridad y accesibilidad, un chequeo propio que prohíbe `innerHTML`, `bypassSecurityTrust` y guardar datos en el navegador, y `npm audit` sin vulnerabilidades.
- **Diseño propio** con Tailwind CSS v4: tokens de color y tipografía en un solo lugar, fuentes servidas desde el propio sitio.
- **Pruebas** unitarias y de componentes con Vitest.

## Stack

Angular 22 (componentes standalone, signals, sin zone.js) · Tailwind CSS v4 · Vitest · ESLint con angular-eslint.

Sin librería de componentes ni de estado: el diseño es propio y el estado de cada pantalla cabe en signals.

## Cómo correrlo

Necesitas Node 22.22 o más nuevo (o Node 24) y la API corriendo en `http://localhost:5207` (ver su README).

```bash
npm install
npm start            # http://localhost:4200, con proxy de /api y /auth hacia la API
npm run verify       # lint + chequeo de seguridad + pruebas + build + npm audit
```

Para tener un usuario, crea una empresa con la ruta de administración de la API; la respuesta trae el token de invitación del primer admin:

```bash
curl -s -X POST http://localhost:5207/admin/accounts \
  -H "X-Admin-Key: dev-admin-key-solo-local" -H "Content-Type: application/json" \
  -d '{"name":"Tienda Aurora","currency":"COP","ownerEmail":"ana@tiendaaurora.com"}'
```

y abre `http://localhost:4200/invitacion#<token>` para fijar la contraseña.

### Scripts

| Script | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo con el proxy de `proxy.conf.mjs`. |
| `npm test` | Pruebas en modo observación. |
| `npm run test:ci` | Pruebas una sola vez. |
| `npm run lint` | ESLint sobre TypeScript y plantillas. |
| `npm run check:security` | Busca construcciones peligrosas en `src` (ver `scripts/check-security.mjs`). |
| `npm run verify` | Todo lo anterior, los tipos de `e2e`, el build de producción y `npm audit`. Es lo que debe pasar antes de cada commit. |
| `npm run e2e` | Pruebas de punta a punta con Playwright: build de producción, CSP real y una API contra una base de pruebas. Necesita `CRM_API_URL` y `CRM_ADMIN_KEY`; pasos en [`e2e/README.md`](e2e/README.md). |

## Estructura

```
src/app/
  core/        sesión, guards, interceptor, contratos de la API y fachadas HTTP (core/data)
  shared/      piezas de interfaz (botón, campo, alerta), formatos y reglas compartidas
  layout/      marco con la barra superior
  features/    una carpeta por sección: auth, account, customers, y las que vienen
  testing/     datos falsos para las pruebas
docs/          arquitectura, decisiones, seguridad y hoja de ruta
scripts/       chequeos que corren en `npm run verify`
```

Más detalle en [`docs/arquitectura.md`](docs/arquitectura.md).

## Documentación

- [`docs/arquitectura.md`](docs/arquitectura.md): cómo está armado y el recorrido de una petición.
- [`docs/decisiones.md`](docs/decisiones.md): qué elegí, qué descarté y por qué.
- [`docs/seguridad.md`](docs/seguridad.md): amenazas consideradas, defensas y encabezados para producción.
- [`docs/roadmap.md`](docs/roadmap.md): qué está hecho y qué falta.
