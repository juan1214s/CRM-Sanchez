# Arquitectura

El dashboard es una aplicación Angular de una sola página que habla con la API del CRM por HTTP. No tiene servidor propio: en producción son archivos estáticos detrás del mismo dominio que la API.

```
Navegador ──► CloudFront (o Nginx) ──┬─► /api/*, /auth/*  ──► API .NET
                                     └─► todo lo demás    ──► archivos del dashboard (S3)
```

En desarrollo el papel de CloudFront lo hace el servidor de Angular con `proxy.conf.mjs`: `ng serve` sirve el front en el puerto 4200 y reenvía `/api/` y `/auth/` a la API en el 5207.

Por qué el mismo dominio y no dos: [`decisiones.md`](decisiones.md), "Front y API bajo el mismo origen".

## Carpetas

| Carpeta | Qué va ahí | Puede importar de |
|---|---|---|
| `core/api` | Contratos de la API (interfaces que copian los DTO, con sus límites), paginación y la lectura de errores ProblemDetails. | nada |
| `core/auth` | Estado de la sesión (`AuthSession`), guards, interceptor y validación de `returnUrl`. | `core/api` |
| `core/data` | Una fachada HTTP por recurso de la API (`CustomersApi`, `TasksApi`, `OrdersApi`, `WebhooksApi`, `AdminApi`) y la caché de nombres `CustomerNames`. Son de `core` porque varias secciones las usan (el listado de clientes muestra tareas y órdenes). | `core/api`, `core/auth` |
| `shared` | Piezas de interfaz (`AppButton`, `AppField`, `AppAlert`, `CustomerLink`, `CustomerPicker`, `OneTimeSecret`), formatos (`money`, textos de estados) y reglas compartidas (contraseñas, iniciales). | `core` |
| `layout` | El marco de las pantallas con sesión: barra superior y navegación. | `core`, `shared` |
| `features/<sección>` | Pantallas de cada sección y la lógica que solo ella usa (por ejemplo, `customer-filters.ts`). | `core`, `shared` |
| `testing` | Datos falsos y helpers para las pruebas. Ningún archivo de la app lo importa. | `core` |

Una sección nunca importa de otra sección. Si dos la necesitan, la pieza sube a `shared` o a `core`.

## Recorrido al abrir el dashboard

1. El navegador pide `/clientes`. Como no es `/api` ni `/auth`, recibe `index.html` y el JavaScript de Angular.
2. La ruta `''` tiene el guard `requireSession`, que llama a `AuthSession.ensureLoaded()`.
3. `ensureLoaded()` hace `GET /api/me` una sola vez por carga de la página. El navegador adjunta la cookie `crm_session` porque la petición va al mismo origen.
   - **200**: la respuesta (empresa, usuario y rol) queda en un signal y el guard deja pasar.
   - **401**: no hay sesión. El guard redirige a `/login?returnUrl=/clientes`.
   - **Error de red o 500**: se trata como "sin sesión" para no dejar la pantalla en blanco, pero no se recuerda: el próximo intento vuelve a preguntar.
4. Se carga `AppShell` (barra superior) y dentro la pantalla pedida. Cada pantalla es un chunk aparte (`loadComponent`): quien solo usa Clientes no descarga el código de Webhooks.

## Recorrido de una acción

Ejemplo: cambiar la contraseña en Mi cuenta.

1. `MyAccountPage` valida el formulario con las mismas reglas que la API (`shared/password-rules.ts`). Si algo falla, muestra el mensaje sin llamar a la API.
2. Llama a `AuthSession.changePassword()`, que hace `POST /api/me/password`. Las pantallas nunca usan `HttpClient` directamente: pasan por la fachada de su sección.
3. La petición atraviesa `sessionExpiredInterceptor`. Si la API responde 401, la sesión dejó de servir (venció, otro navegador cambió la contraseña o un admin quitó el acceso): se olvida la sesión y se va al login con `?expirada=1`.
4. Cualquier otro error llega a la pantalla, que lo convierte en texto con `problemMessage()`: usa el `title` del ProblemDetails de la API, que ya está escrito para personas, o un mensaje genérico. Nunca muestra el texto técnico de una excepción.

## Recorrido de una lectura

Ejemplo: el listado de clientes filtrado por `/clientes?status=blocked&page=2`.

1. El router entrega los query params como inputs de `CustomersListPage` (`withComponentInputBinding`).
2. `toCustomerSearch()` los valida: un estado desconocido, un gasto negativo o una página que no es número se ignoran, porque la URL la puede escribir cualquiera y la API respondería 400.
3. Un `rxResource` lee ese filtro y llama a `CustomersApi.list()`. Si el filtro cambia mientras una petición sigue en curso, la anterior se cancela y su respuesta nunca llega a la pantalla.
4. Cambiar un filtro no toca el estado: navega a la misma ruta con otros query params, y el paso 1 se repite. Así la búsqueda sobrevive a una recarga, el botón "atrás" funciona y el enlace se puede compartir.

En la ficha de un cliente, la página guarda la ficha en un signal y cada bloque (etiquetas, tracking, consentimiento…) emite la ficha nueva que devolvió la API. Como cambia `updatedAt`, la línea de tiempo se recarga sola y muestra el evento que se acaba de crear.

## Estado

No hay librería de estado. Cada pantalla guarda lo suyo en signals, y lo compartido vive en servicios `providedIn: 'root'` que exponen signals de solo lectura: la sesión (`AuthSession`) y los nombres de cliente que muestran Tareas y el detalle de una orden (`CustomerNames`, una petición por cliente, compartida por todas las filas que lo muestran; el listado de órdenes ya recibe el nombre en cada orden).

Nada se guarda en el almacenamiento del navegador: ver [`seguridad.md`](seguridad.md).

## Estilos

Tailwind CSS v4 con los tokens del diseño en `src/styles.css` (`@theme`): colores (`bg-ground`, `text-accent`…) y fuentes (`font-display`). Los componentes no tienen CSS propio, y ESLint lo hace cumplir.

Lo que se repite se vuelve una directiva sobre el elemento nativo (`<button appButton>`, `<input appField>`), no un componente que lo envuelve. Así se conservan el foco, el teclado, `routerLink` y los formularios reactivos sin adaptadores.

## Patrones

| Patrón | Dónde | Por qué |
|---|---|---|
| Fachada | `AuthSession`, `CustomersApi`, `TasksApi`, `OrdersApi` | Las pantallas no conocen URLs ni HTTP; cambiar una ruta de la API toca un solo archivo. |
| Recurso reactivo | `rxResource` en listados y fichas | La carga depende de signals (filtros, id); cancela la petición vieja y expone carga, error y valor sin código a mano. |
| Componentes contenedor y de presentación | `CustomerDetailPage` y sus bloques | La página tiene la ficha; cada bloque recibe la ficha y emite la nueva. Un bloque no sabe de los demás. |
| Interceptor (cadena de responsabilidad) | `sessionExpiredInterceptor` | La reacción a una sesión vencida es la misma en todas las pantallas y no se repite en cada una. |
| Guard | `requireSession`, `requireAdmin`, `requireGuest` | Decide qué pantalla se muestra antes de cargarla. |
| Directiva de atributo | `AppButton`, `AppField`, `AppLabel` | Reutiliza el estilo sin esconder el elemento nativo. |
| Carga diferida | `loadComponent` en cada ruta | Cada sección se descarga cuando se abre. |
