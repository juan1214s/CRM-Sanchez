# Arquitectura

El dashboard es una aplicación Angular de una sola página que habla con la API del CRM por HTTP. No tiene servidor propio: en producción son archivos estáticos detrás del mismo dominio que la API.

```
Navegador ──► CloudFront (o Nginx) ──┬─► /api/*, /auth/*  ──► API .NET
                                     └─► todo lo demás    ──► archivos del dashboard (S3)
```

En desarrollo el papel de CloudFront lo hace el servidor de Angular con `proxy.conf.json`: `ng serve` sirve el front en el puerto 4200 y reenvía `/api/` y `/auth/` a la API en el 5207.

Por qué el mismo dominio y no dos: [`decisiones.md`](decisiones.md), "Front y API bajo el mismo origen".

## Carpetas

| Carpeta | Qué va ahí | Puede importar de |
|---|---|---|
| `core/api` | Contratos de la API (interfaces que copian los DTO) y la lectura de errores ProblemDetails. | nada |
| `core/auth` | Estado de la sesión (`AuthSession`), guards, interceptor y validación de `returnUrl`. | `core/api` |
| `shared` | Piezas de interfaz sin estado (`AppButton`, `AppField`, `AppAlert`) y reglas compartidas (contraseñas, iniciales). | `core` |
| `layout` | El marco de las pantallas con sesión: barra superior y navegación. | `core`, `shared` |
| `features/<sección>` | Pantallas de cada sección y, desde la parte 2, su servicio de datos. | `core`, `shared` |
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

## Estado

No hay librería de estado. Cada pantalla guarda lo suyo en signals, y lo compartido (la sesión) vive en un servicio `providedIn: 'root'` que expone signals de solo lectura. Si una sección necesita compartir más (por ejemplo, el nombre de los clientes entre Tareas y Órdenes), tendrá su propio servicio con caché en memoria.

Nada se guarda en el almacenamiento del navegador: ver [`seguridad.md`](seguridad.md).

## Estilos

Tailwind CSS v4 con los tokens del diseño en `src/styles.css` (`@theme`): colores (`bg-ground`, `text-accent`…) y fuentes (`font-display`). Los componentes no tienen CSS propio, y ESLint lo hace cumplir.

Lo que se repite se vuelve una directiva sobre el elemento nativo (`<button appButton>`, `<input appField>`), no un componente que lo envuelve. Así se conservan el foco, el teclado, `routerLink` y los formularios reactivos sin adaptadores.

## Patrones

| Patrón | Dónde | Por qué |
|---|---|---|
| Fachada | `AuthSession` y, desde la parte 2, un servicio por sección | Las pantallas no conocen URLs ni HTTP; cambiar una ruta de la API toca un solo archivo. |
| Interceptor (cadena de responsabilidad) | `sessionExpiredInterceptor` | La reacción a una sesión vencida es la misma en todas las pantallas y no se repite en cada una. |
| Guard | `requireSession`, `requireAdmin`, `requireGuest` | Decide qué pantalla se muestra antes de cargarla. |
| Directiva de atributo | `AppButton`, `AppField`, `AppLabel` | Reutiliza el estilo sin esconder el elemento nativo. |
| Carga diferida | `loadComponent` en cada ruta | Cada sección se descarga cuando se abre. |
