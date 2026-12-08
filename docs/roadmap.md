# Hoja de ruta

El dashboard se construye por partes. Cada parte termina con `npm run verify` en verde y un commit.

## ✅ Parte 1. Base y acceso

- Proyecto Angular 22 con Tailwind v4, ESLint con reglas de seguridad y accesibilidad, chequeo de seguridad propio y `npm audit`.
- Tokens del diseño, fuentes servidas desde el propio sitio, piezas `appButton`, `appField`, `appLabel` y `app-alert`.
- Sesión: `AuthSession`, guards `requireSession` / `requireAdmin` / `requireGuest` e interceptor de sesión vencida.
- Pantallas: iniciar sesión, aceptar invitación, mi cuenta (cambiar contraseña y cerrar sesión), y la barra superior con navegación según el rol.
- Las demás secciones muestran "en construcción".

## ✅ Parte 2. Clientes

- Listado en tarjetas con búsqueda, filtros (estado, etiqueta, tracking, gasto mínimo) y paginación, todo en la URL. Cada tarjeta muestra total gastado, número de órdenes y última compra (campos que la API agregó al listado para esto). Al lado, los paneles "Para hoy" y "Últimas órdenes".
- Alta de cliente con tracking y consentimiento.
- Ficha: datos editables, etiquetas, bloquear y desbloquear, eliminar con confirmación, consentimiento de marketing, direcciones, origen (tracking), notas, línea de tiempo con "Ver más", órdenes y tareas del cliente.
- Fachadas `CustomersApi`, `TasksApi` y `OrdersApi` en `core/data`, que reutilizan las partes 3 y 4.

## ✅ Parte 3. Operación

- Tareas: pendientes agrupadas en vencidas, hoy, próximas y sin fecha (con "Cargar más" pasadas las 100); hechas paginadas; crear eligiendo el cliente con un buscador accesible, y completar.
- Órdenes: listado con filtro de estado y paginación en la URL; detalle con productos y totales; cambio de estado limitado a las transiciones que acepta la API, con confirmación para cancelar y reembolsar.
- Nombres de cliente en tareas y órdenes resueltos con `CustomerNames`, una caché en memoria atada a la empresa de la sesión (la API solo devuelve `customerId`).
- Las órdenes de la ficha y del panel "Últimas órdenes" ahora abren el detalle de la orden.
- Filtros de órdenes (rama `feature/filtros-ordenes`, con la API de la misma rama): búsqueda rápida por id del cliente, email o apellido; varios estados a la vez; rango rápido o personalizado por fecha de compra o de modificación; panel con número de orden, id del pago, nombre, apellido, email y teléfono. Todo en la URL. La columna Cliente usa los datos que ahora trae cada orden, sin `CustomerNames`, y marca a los clientes borrados.
- Filtros de clientes (rama `feature/filtros-clientes`, con la API de la misma rama): el buscador también encuentra por id; rango rápido o personalizado por fecha de alta, de modificación o de última compra; en "Más filtros", nombre, apellido, email, teléfono, consentimiento de marketing y gasto mínimo y máximo, además de etiqueta y tracking. Los rangos y la limpieza de textos se comparten con Órdenes (`shared/date-range.ts`, `shared/search-text.ts`).

## ✅ Parte 4. Administración

- Webhooks: suscripciones (crear con `https` y eventos elegidos o todos, desactivar con confirmación), secreto que se muestra una vez y últimas entregas filtrables por estado.
- Equipo (solo admin): invitar, cambiar rol, desactivar y reactivar, y dar un enlace nuevo (restablecer el acceso pide confirmación). El front arma el enlace `/invitacion#token`. Nadie puede cambiarse el rol ni desactivarse a sí mismo.
- API keys (solo admin): crear con nombre y permiso de solo lectura, key que se muestra una vez, revocar con confirmación.
- `OneTimeSecret`: una sola pieza para los tres secretos, con copiar al portapapeles.
- Se retiró la página "en construcción": ya no queda ninguna sección sin hacer.
- Webhooks pasó a ser solo de admin, en la API (PR #5 del backend, ya en `main`) y en el front (ver [`seguridad.md`](seguridad.md)).

## ✅ Parte 5. Cierre

- Pruebas de punta a punta con Playwright contra una API de verdad y una base aparte: acceso, clientes, roles, administración (ver [`e2e/README.md`](../e2e/README.md)).
- El build de producción se prueba con la CSP y los encabezados de [`seguridad.md`](seguridad.md); cualquier violación hace fallar la prueba.
- Revisión final de la documentación.

## Después

- Despliegue en AWS (S3 + CloudFront con la política de encabezados de [`seguridad.md`](seguridad.md)), probablemente con Terraform.
- CI que corra `npm run verify` en cada pull request.
