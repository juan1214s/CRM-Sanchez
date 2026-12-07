# Seguridad

Qué amenazas consideré para el dashboard, cómo se defiende de cada una y qué tiene que configurar el servidor que lo publica.

El principio general: **el front no es una barrera de seguridad**. Todo su código llega al navegador y se puede modificar. Quien decide qué se puede ver y hacer es la API, en cada petición. El trabajo del front es no abrir agujeros nuevos: no filtrar la sesión, no ejecutar código ajeno y no llevar a la persona a donde no quería ir.

## Amenazas y defensas

| Amenaza | Defensa | Dónde |
|---|---|---|
| Robo de la sesión con un script inyectado (XSS) | La sesión es la cookie `crm_session`: `HttpOnly` (ningún script la lee) y `SameSite=Strict`. El front no guarda tokens en ningún lado. | API (`SessionCookie.cs`), `AuthSession` |
| XSS por HTML sin escapar | Angular escapa todo lo que se interpola. Están prohibidos `[innerHTML]`, `innerHTML =`, `insertAdjacentHTML`, `document.write` y `bypassSecurityTrust*`. | `scripts/check-security.mjs` |
| XSS que logra colarse igual | CSP estricta: solo scripts y estilos del propio origen, sin `unsafe-inline` ni `unsafe-eval`. | Encabezados (abajo), `angular.json` |
| Peticiones falsificadas desde otro sitio (CSRF) | `SameSite=Strict`: el navegador no envía la cookie en peticiones que nacen en otro sitio. Además, las rutas que reciben datos exigen cuerpo `application/json`, que un formulario de otro sitio no puede enviar. | API |
| Redirección abierta tras el login (phishing) | `returnUrl` solo acepta rutas internas. | `safeReturnUrl` |
| Fuga del token de invitación | Viaja en el fragmento (`#`), que no llega al servidor ni a los logs, y se borra de la barra de direcciones al leerlo. `Referrer-Policy: no-referrer`. | `invitation-token.ts`, `index.html` |
| Enumeración de usuarios | El login muestra el mismo mensaje para email inexistente, contraseña mala o cuenta bloqueada, igual que la API. | `LoginPage` |
| Contraseña olvidada en pantalla | Tras un intento fallido el campo se vacía. Los campos usan `autocomplete` correcto para que el gestor de contraseñas haga su trabajo. | `LoginPage`, `MyAccountPage` |
| Datos de clientes con HTML o scripts (nombres, notas, tracking que manda una tienda) | Siempre se interpolan como texto. La línea de tiempo lee `data` campo por campo y solo usa los que son del tipo esperado. Hay una prueba que pinta un nombre con `<img onerror>` y comprueba que no aparece ninguna imagen. | `timeline-events.ts`, `customer-detail-page.spec.ts` |
| Parámetros de la URL manipulados | Los filtros del listado se validan antes de llegar a la API; un id que no es número muestra "no existe" sin llamar a la API. Los nombres de etiqueta van codificados en la ruta (`encodeURIComponent`). | `customer-filters.ts`, `CustomersApi` |
| Nombres de clientes de otra empresa en la misma pestaña | Cerrar sesión no recarga la página. La caché `CustomerNames` recuerda a qué empresa pertenece y se vacía si entra alguien de otra, antes de responder. Hay una prueba para ese caso. | `CustomerNames` |
| Cambios de estado de orden no permitidos o irreversibles por error | El front solo ofrece las transiciones de la API (`ORDER_TRANSITIONS`), y cancelar o reembolsar pide confirmación. La API vuelve a validar. | `OrderDetailPage` |
| Ver datos de otra empresa | La API filtra todo por la empresa de la sesión y responde 404 a lo ajeno; el front lo muestra igual que un cliente que no existe, sin distinguir. | API, `CustomerDetailPage` |
| Sesión vencida o revocada | Un 401 en `/api` olvida la sesión en memoria y lleva al login. | `sessionExpiredInterceptor` |
| Secretos que se muestran una vez (API keys, secretos de webhook, enlaces de invitación) | Viven solo en el signal de la pantalla que los recibió y se olvidan al cerrar el aviso o salir. Nunca pasan por el almacenamiento del navegador ni por la URL de la app. El enlace de invitación lleva el token en el fragmento. | `OneTimeSecret`, `invitationLink` |
| Un admin que se quita el acceso por error | Nadie puede cambiar su propio rol ni desactivarse desde Equipo. La API además impide dejar la empresa sin admins (409). | `TeamPage`, API |
| Restablecer un acceso sin querer | Restablecer anula la contraseña y cierra las sesiones en el acto: pide confirmación. Revocar una key y desactivar un webhook, también. | `TeamPage`, `ApiKeysPage`, `WebhooksPage` |
| Webhooks que mandan datos de clientes en claro | El formulario exige `https` y rechaza URLs con usuario y contraseña, igual que la API. Cada entrega va firmada con HMAC-SHA256. | `webhook-url.ts`, API |
| Respuestas de receptores de webhooks con HTML | Se recortan y se muestran como texto. Hay una prueba con `<script>`. | `WebhooksPage` |
| Clickjacking (el CRM dentro de un iframe ajeno) | `frame-ancestors 'none'` en la CSP y `X-Frame-Options: DENY`. | Encabezados (abajo) |
| Dependencias con vulnerabilidades conocidas | `npm audit` en `npm run verify`; `package-lock.json` en el repositorio para instalar siempre lo mismo. | `package.json` |
| Fuga de datos a terceros | Sin analytics, sin CDNs, fuentes servidas desde el propio sitio. | `styles.css` |

## Lo que se revisa en cada `npm run verify`

1. **ESLint**, con reglas de Angular, de accesibilidad y además:
   - `no-inline-styles`: nada de `style="…"` en plantillas (lo bloquearía la CSP).
   - `component-max-inline-declarations` con `styles: 0`: ningún componente tiene CSS propio.
   - `prefer-on-push-component-change-detection`.
2. **`check:security`**: busca en `src` construcciones que abren XSS o fugas, en `.ts` y `.html`. Existe porque ESLint no tiene una regla que prohíba `[innerHTML]` en las plantillas.
3. **Pruebas**, incluidas las de `safeReturnUrl`, el token de invitación, el interceptor y los guards.
4. **Build de producción**, configurado para no generar estilos ni scripts inline (`inlineCritical: false`).
5. **`npm audit`** de todas las dependencias.

## Encabezados para producción

El dashboard son archivos estáticos: los encabezados de seguridad los pone quien los sirve. En AWS es una *Response headers policy* de CloudFront asociada al comportamiento por defecto (el de los archivos del dashboard).

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin
```

Además:
- `index.html` con `Cache-Control: no-cache`, para que un despliegue nuevo se vea de inmediato. Los demás archivos llevan un hash en el nombre y pueden cachearse un año (`immutable`).
- Toda ruta que no sea un archivo ni `/api` ni `/auth` debe responder `index.html` (respuesta de error 403/404 de S3 → `/index.html` con 200), para que funcionen los enlaces directos como `/clientes`.

### Por qué cada directiva

- `script-src 'self'` y `style-src 'self'`: el build no genera nada inline (ver `inlineCritical` en `angular.json` y la decisión de Tailwind en [`decisiones.md`](decisiones.md)). Si alguien inyecta un `<script>` o un `<style>`, el navegador no lo ejecuta.
- `connect-src 'self'`: el front solo habla con la API en su mismo origen. Un script inyectado no podría mandar datos a otro servidor con `fetch`.
- `img-src 'self' data:`: `data:` solo para íconos pequeños que el CSS pueda incluir.
- `frame-ancestors 'none'`: nadie puede meter el CRM en un iframe para engañar clics.
- `form-action 'self'` y `base-uri 'self'`: un `<form>` o un `<base>` inyectado no puede mandar datos a otro sitio.

## Pendiente en la API

- **Webhooks sin restricción de rol.** Las rutas `/api/webhooks/*` aceptan a cualquier usuario con sesión y a cualquier API key que no sea de solo lectura. Un `member`, o una key filtrada de la tienda, puede suscribir una URL propia a `*` y recibir los datos de cada cliente nuevo. Equipo y API keys ya exigen admin; webhooks debería también (`RequireAdmin()` en el grupo). Mientras tanto, el front muestra Webhooks a todos porque la API lo permite: esconderlo daría una falsa sensación de protección.

## Fuera del alcance del front

Estas defensas existen, pero son de la API y están documentadas en su repositorio: hash de contraseñas (PBKDF2), bloqueo tras 5 intentos fallidos, invalidación de sesiones al cambiar contraseña o rol, aislamiento de datos entre empresas y validación de cada entrada.
