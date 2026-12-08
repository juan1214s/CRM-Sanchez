# Decisiones de diseño

Registro de las decisiones que no son obvias leyendo el código: qué elegí, qué descarté y por qué.

---

## Front y API bajo el mismo origen

**Decisión.** En producción el dashboard y la API se sirven desde el mismo dominio: CloudFront manda `/api/*` y `/auth/*` a la API, y todo lo demás a los archivos del dashboard. En desarrollo lo hace el proxy de `ng serve`.

**Por qué.** La sesión es una cookie `SameSite=Strict`. Con el mismo origen, el navegador la envía sola y no hace falta CORS, ni `withCredentials`, ni relajar `SameSite`. Con dos dominios habría que abrir CORS con credenciales, que es justo la configuración que más se equivoca, y la cookie tendría que ser `SameSite=None`, que la expone a peticiones desde otros sitios.

**Descartado.** Un token JWT en el almacenamiento del navegador para no depender de cookies. Cualquier script que lograra ejecutarse en la página (una dependencia comprometida, un XSS) podría leerlo y llevárselo. Una cookie HttpOnly no la puede leer ningún script.

---

## Las pantallas de acceso no empiezan por /api ni /auth

**Decisión.** Las URL del front están en español y ninguna empieza por `/api` ni por `/auth`. La pantalla de API keys vive en `/claves-api`.

**Por qué.** El proxy de desarrollo y CloudFront deciden por prefijo. `/api-keys` empieza por `/api`, así que el proxy la mandaría a la API y la pantalla nunca cargaría. `app.spec.ts` tiene una prueba que falla si una ruta del front usa esos prefijos.

**Trampa evitada.** Las claves de `proxy.conf.mjs` llevan la barra final (`/api/`, `/auth/`) por la misma razón.

---

## Tailwind con tokens y sin CSS por componente

**Decisión.** Todos los estilos son clases de Tailwind en las plantillas. Los colores y las fuentes del diseño están una sola vez en `@theme` (`src/styles.css`). Ningún componente tiene `styles` ni `styleUrl`, y ESLint lo prohíbe.

**Por qué.**
- **CSP.** Angular inyecta los estilos de cada componente como bloques `<style>` en la página. Con eso, la CSP tendría que permitir `style-src 'unsafe-inline'`. Sin estilos de componente, todo el CSS es un archivo y la política queda en `style-src 'self'`.
- **Un solo lugar para el diseño.** Cambiar el acento es cambiar `--color-accent`, no buscar `#b4410e` en veinte archivos.

**Descartado.** `@apply` en un archivo de "componentes CSS". Mezcla los dos mundos y esconde de dónde sale cada estilo. Lo que se repite se vuelve una directiva de Angular (`appButton`, `appField`) con sus clases adentro.

---

## Directivas sobre el elemento nativo, no componentes que lo envuelven

**Decisión.** `<button appButton>` y `<input appField>` en vez de `<app-button>` y `<app-input>`.

**Por qué.** Un componente que envuelve un `<input>` rompe los formularios reactivos (necesita implementar `ControlValueAccessor`), el autocompletado y los gestores de contraseñas. Uno que envuelve un `<button>` pierde `type="submit"`, `disabled` y `routerLink`, o tiene que reenviarlos uno por uno. La directiva solo agrega clases: el elemento sigue siendo el de siempre, con su accesibilidad intacta.

---

## Fuentes servidas desde el propio sitio

**Decisión.** Inter y Space Grotesk vienen de los paquetes `@fontsource-variable` y se publican con el build, no se cargan de Google Fonts.

**Por qué.** Con Google Fonts, la CSP tendría que permitir `fonts.googleapis.com` y `fonts.gstatic.com`, y cada vez que alguien abre el CRM su navegador le avisa a Google. Desde el propio sitio no hay otro origen que permitir ni a quién avisar.

---

## La sesión se pregunta a la API, no se guarda

**Decisión.** Al cargar la página, `AuthSession` llama a `GET /api/me` una vez. La respuesta vive en memoria (un signal) y se pierde al recargar.

**Por qué.** La única fuente de verdad sobre la sesión es la cookie, que el front no puede leer. Guardar "estoy logueado" en el navegador crearía una segunda verdad que se desincroniza: la API puede invalidar la sesión (cambio de contraseña, usuario desactivado) y el navegador seguiría creyendo que sigue abierta.

**Trampa evitada.** Si varios guards preguntan a la vez, comparten la misma petición. Un error de red no se recuerda como "sin sesión": se permite reintentar.

---

## Guards que no confían en sí mismos

**Decisión.** Los guards deciden qué pantalla mostrar, pero ninguna regla de acceso depende de ellos: la API comprueba la cookie y el rol en cada petición.

**Por qué.** Todo el código del front llega al navegador y se puede modificar desde las herramientas de desarrollo. Un member que se salte `requireAdmin` vería la pantalla de API keys vacía, porque `/api/api-keys` le responde 403.

**Trampa evitada.** En un guard `async`, `inject()` solo funciona antes del primer `await`. Una prueba lo detectó en `requireAdmin`.

---

## returnUrl solo hacia rutas internas

**Decisión.** Después del login se vuelve a `returnUrl` solo si es una ruta interna (`safeReturnUrl`). Si no, se va a `/clientes`.

**Por qué.** Sin esa comprobación, un enlace `…/login?returnUrl=https://sitio-falso.com` dejaría a la persona, recién autenticada y confiada, en un sitio que imita al CRM y le pide la contraseña "otra vez". Se rechazan URLs absolutas, `//dominio` y `/\dominio` (los navegadores leen las dos últimas como otro dominio), caracteres de control y las propias pantallas de acceso (bucle).

---

## El token de invitación va en el fragmento de la URL

**Decisión.** El enlace de invitación es `/invitacion#inv_…`, no `/invitacion?token=inv_…`. Al abrir la página, el token se lee y se borra de la barra de direcciones con `history.replaceState`.

**Por qué.** El navegador nunca envía el fragmento al servidor: el token no queda en los logs de CloudFront, del proxy ni de la API, ni en el encabezado `Referer`. Borrarlo de la barra evita que quede en el historial, en una captura de pantalla o en un enlace copiado.

---

## Mismos mensajes de error que la API

**Decisión.** Los errores se muestran con el `title` del ProblemDetails de la API, que ya está escrito en español para personas. Si no viene, se muestra un mensaje genérico. El login muestra siempre "Email o contraseña incorrectos." ante un 401.

**Por qué.** La API ya decide qué se puede decir. Por ejemplo, no revela si un email existe ni si la cuenta está bloqueada por intentos fallidos. Si el front tradujera los errores por su cuenta podría contar más de lo que la API quiso, o mostrar el texto técnico de una excepción.

---

## Sin zone.js y con OnPush en todos los componentes

**Decisión.** La aplicación usa la detección de cambios por signals de Angular 22 (sin zone.js). ESLint exige `ChangeDetectionStrategy.OnPush` en cada componente.

**Por qué.** Cada pantalla se vuelve a pintar solo cuando cambia un signal que lee o llega un evento suyo, no ante cualquier `setTimeout` de la página. Es más rápido y más predecible.

**Trampa evitada.** En las pruebas, `fixture.whenStable()` no espera a las promesas propias del componente (un `submit` async). El helper `settle()` espera a que terminen antes de revisar la pantalla.

**Otra trampa evitada.** Con `resource`, Angular no se considera estable mientras haya una petición sin responder, así que `whenStable()` se queda esperando para siempre si la prueba todavía no respondió la petición falsa. Las pantallas que cargan datos se prueban con `render()`, que deja correr las promesas y vuelve a pintar sin esperar estabilidad.

---

## Los filtros del listado viven en la URL

**Decisión.** Búsqueda, estado, etiqueta, tracking, gasto mínimo y página son query params (`/clientes?text=ana&page=2`). Cambiar un filtro es navegar. Al escribir en el buscador se espera 300 ms y se reemplaza la entrada del historial en vez de agregar una por letra.

**Por qué.** Al volver de la ficha de un cliente, el listado está como se dejó. Una recarga no pierde la búsqueda y un enlace se puede pasar a otra persona del equipo.

**Descartado.** Guardar los filtros en un servicio: se pierden al recargar, y el botón "atrás" no los respeta.

**Trampa evitada.** La URL la puede escribir cualquiera. `toCustomerSearch()` descarta lo que la API rechazaría (`status=borrado`, `minSpent=-1`, `page=x`) para que un enlace viejo o editado a mano muestre el listado en vez de un error.

---

## Las fachadas HTTP viven en core/data, no en cada sección

**Decisión.** `CustomersApi`, `TasksApi` y `OrdersApi` están en `core/data`, una por recurso de la API.

**Por qué.** El listado de clientes muestra tareas ("Para hoy") y órdenes ("Últimas órdenes"), y la ficha muestra las tareas del cliente. Si cada fachada viviera en su sección, Clientes importaría de Tareas y de Órdenes, y la regla "una sección no importa de otra" se rompería.

---

## La ficha se reemplaza con la respuesta de cada acción

**Decisión.** Bloquear, editar, cambiar el tracking o el consentimiento usan la ficha que devuelve la API para reemplazar la que se muestra. Para etiquetas y notas, que devuelven otra cosa, se arma la ficha nueva a partir de la anterior. Agregar una dirección vuelve a pedir la ficha.

**Por qué.** Lo que se ve es lo que la API guardó, no lo que el front supone que guardó (la API normaliza: etiquetas en minúsculas, país en mayúsculas). Pedir la ficha entera después de cada clic sería una petición de más.

**Trampa evitada.** Una dirección nueva marcada como predeterminada le quita esa marca a otra del mismo tipo. Sumarla a la lista local dejaría dos predeterminadas en pantalla; por eso ahí sí se vuelve a pedir la ficha.

---

## El consentimiento del alta va en un segundo paso

**Decisión.** La API no recibe el consentimiento en `POST /api/customers`. Si se marca en el formulario, después del alta se llama a `PUT /api/customers/{id}/consent`. Si ese segundo paso falla, igual se abre la ficha, con un aviso para marcarlo ahí.

**Por qué.** En ese punto el cliente ya existe. Dejar a la persona en el formulario con un error la llevaría a enviarlo otra vez y a recibir un 409 por email repetido.

---

## Eliminar pide confirmación en la misma pantalla

**Decisión.** "Eliminar" muestra una franja de confirmación (`role="alertdialog"`) con el nombre del cliente. No se usa `confirm()` del navegador.

**Por qué.** `confirm()` no se puede adaptar al diseño ni explicar qué pasa con el historial, y bloquea toda la página. La franja dice que el borrado es lógico: el cliente desaparece pero su historia se conserva.

---

## El panel "Para hoy" filtra en el navegador

**Decisión.** La API no filtra tareas por fecha límite. El panel pide hasta 100 tareas abiertas y se queda con las vencidas o que vencen hoy.

**Por qué.** Es una sola petición y alcanza para una empresa pequeña o mediana. Si alguna vez hay más de 100 tareas abiertas, el panel puede omitir alguna; la sección Tareas (parte 3) las muestra todas. Si eso pasa seguido, el arreglo es un filtro `dueBefore` en la API, no paginar aquí.

---

## Nombres de cliente con una caché atada a la empresa

> **Actualización (filtros de órdenes).** El listado de órdenes ya no usa esta caché: la API agregó `customerName`, `customerEmail` y `customerDeleted` a cada orden (campos nuevos, sin romper el contrato de las tiendas). Una página de órdenes es una sola petición. Tareas y el detalle de la orden la siguen usando.

**Decisión.** Tareas y órdenes solo traían `customerId`. `CustomerNames` pide cada cliente una vez (`GET /api/customers/{id}`) y todas las filas que lo muestran leen el mismo signal. Guarda el id de la empresa dueña de la caché y la vacía si la sesión pasa a ser de otra empresa.

**Por qué.** Una página de 20 órdenes suele tener pocos clientes distintos: son pocas peticiones, y la segunda visita no pide nada.

**Descartado.** Agregar el nombre del cliente a las respuestas de tareas y órdenes en la API. Sería lo más eficiente, pero cambia contratos que ya usan las tiendas; queda como mejora si la cantidad de peticiones se nota.

**Trampa evitada.** Cerrar sesión no recarga la página, y los ids de cliente son globales. Sin atar la caché a la empresa, alguien que entra después en la misma pestaña vería el nombre del cliente 7 de la empresa anterior.

---

## Filtros de órdenes y clientes: rangos en la hora de quien mira

**Decisión.** Los rangos rápidos (Hoy, Últimos 7 días, Últimos 30 días, Este mes) y el personalizado se calculan en el navegador, en la hora local, y se mandan como `[desde, hasta)` en ISO 8601 con la zona (`2026-12-01T00:00:00-05:00`). La URL guarda el rango (`range=today`) y no las fechas.

**Por qué.** "Hoy" es el día de quien mira, no el día en UTC: a las 8 p. m. en Bogotá ya es mañana en UTC, y un rango en UTC partiría el día. La API compara el instante, así que la zona viaja con la fecha. Guardar `range=today` y no las fechas hace que un enlace compartido signifique "hoy" el día que se abre. En el personalizado, el último día cuenta entero: el límite excluido es el día siguiente a las 00:00.

**Una sola implementación.** El cálculo vive en `shared/date-range.ts` y la limpieza de textos y teléfonos en `shared/search-text.ts`; los usan `order-filters.ts` y `customer-filters.ts`. Clientes elige si el rango aplica a la fecha de alta, de modificación o de última compra; Órdenes, a la de compra o de modificación.

**Validación en el front.** `toOrderSearch` y `toCustomerSearch` ignoran lo que la API rechazaría (estado desconocido, fecha inválida, rango de fechas o de gasto invertido, teléfono sin dígitos, consentimiento desconocido) y recortan los textos a los 100 caracteres que acepta la API. Una URL editada a mano muestra resultados en vez de un error.

**El buscador de Clientes también busca por id.** Si lo escrito son solo dígitos, se manda como `q` (que la API interpreta como id) en vez de `text`. Así no hace falta un segundo buscador, y los enlaces viejos con `text=` siguen funcionando.

---

## Las transiciones de una orden se copian de la API

**Decisión.** `ORDER_TRANSITIONS` repite la tabla de `OrderStatusRules` de la API. El detalle solo muestra botones para los estados a los que se puede pasar, y un estado final lo dice en vez de mostrar botones deshabilitados.

**Por qué.** Ofrecer un botón que siempre termina en 400 es un error de diseño, no un mensaje útil. La API sigue siendo la que decide: si la tabla cambia allá y no aquí, la API responde 400 y la pantalla muestra su mensaje.

**Descartado.** Pedir las transiciones a la API. No hay ruta para eso, y la tabla cambia muy rara vez.

---

## Tareas pendientes de a 100, agrupadas en el navegador

**Decisión.** La vista de pendientes pide páginas de 100 (el máximo de la API) y las agrupa en Vencidas, Hoy, Próximas y Sin fecha según el día local. Con más de 100, "Cargar más" suma la página siguiente. Las hechas se paginan de a 20.

**Por qué.** Los grupos solo tienen sentido con todas las tareas a la vista; paginar de a 20 cortaría "Hoy" a la mitad. La API ya las devuelve ordenadas por fecha límite, así que agruparlas es un recorrido.

**Trampa evitada.** "Vencida" se mide contra el inicio del día, no contra la hora actual: una tarea de hoy a las 9:00 sigue en "Hoy" a las 15:00, que es como la piensa el equipo.

---

## Elegir el cliente con un combobox propio

**Decisión.** `CustomerPicker` busca en `GET /api/customers?text=` 300 ms después de la última tecla, muestra hasta 6 resultados y sigue el patrón combobox de ARIA (flechas, Enter, Escape, `aria-activedescendant`).

**Por qué.** Un `<select>` con todos los clientes no escala, y un `<datalist>` no deja guardar el id del elegido ni mostrar el email.

**Trampa evitada.** Si la persona escribe rápido, la respuesta de una búsqueda vieja puede llegar después de la nueva. Cada búsqueda lleva un número y solo se muestra la última.

---

## Los secretos se muestran una vez, en una sola pieza

**Decisión.** La API key, el secreto de un webhook y el enlace de invitación se muestran con `OneTimeSecret`: un campo de solo lectura, "Copiar" y "Ya lo guardé". El valor vive en un signal de la pantalla y se pierde al cerrar el aviso o salir.

**Por qué.** La API solo guarda el hash de esos secretos: perderlo no es grave, porque se genera otro y se revoca el anterior. Guardarlo en el navegador para "no perderlo" sería dejarlo al alcance de cualquier script de la página. Una sola pieza hace que los tres se comporten igual y se prueben una vez.

---

## Nadie se cambia el rol ni se desactiva a sí mismo

**Decisión.** En Equipo, la fila propia no tiene selector de rol ni botones.

**Por qué.** La API solo impide quedarse sin ningún admin. Con dos admins, uno podría bajarse a member de un clic y perder el acceso a Equipo y API keys sin poder deshacerlo. Si alguien quiere dejar de ser admin, se lo pide a otro admin.

---

## Restablecer el acceso pide confirmación; un enlace nuevo para un invitado no

**Decisión.** "Nuevo enlace" para alguien que no ha aceptado su invitación se genera directo. "Restablecer acceso" para alguien que ya entra pide confirmación.

**Por qué.** Las dos llaman a `POST /api/users/{id}/invitation`, pero la API anula la contraseña y cierra las sesiones en el momento, no cuando la persona usa el enlace. Para un invitado no cambia nada; para alguien que está trabajando, lo saca del CRM al instante.

**Trampa evitada.** La primera versión de la pantalla decía que la contraseña dejaba de servir "cuando la persona usa el enlace". Se revisó contra la API antes de publicarlo.

---

## Webhooks solo para admin, primero en la API

**Decisión.** Webhooks es una sección de admin, como Equipo y API keys: no aparece en la barra de un member y la ruta tiene `requireAdmin`.

**Por qué.** Una suscripción decide a qué URL salen los datos de los clientes. Al construir esta pantalla se vio que la API dejaba hacerlo a cualquier sesión y a cualquier API key. Se arregló primero en la API (`RequireAdmin()` en el grupo `/api/webhooks`), y solo entonces se puso el guard aquí.

**Trampa evitada.** Poner el guard en el front sin cambiar la API habría escondido la pantalla y dejado las rutas abiertas: parecería protegido sin estarlo.

---

## Nunca leer `value()` de un resource sin `hasValue()`

**Decisión.** Las listas que vienen de un `rxResource` se leen con `hasValue() ? value() : []`.

**Por qué.** Si la petición falla, `value()` lanza una excepción en vez de devolver `undefined`, y la plantilla entera deja de pintarse. Pasó con el filtro de etiquetas del listado de clientes: si `/api/tags` fallaba, "Más filtros" rompía la pantalla. Hay pruebas para los dos casos.

---

## Pruebas de punta a punta contra el build de producción, con la CSP documentada

**Decisión.** Playwright prueba el build de producción servido por `scripts/serve-prod.mjs`. Ese servidor aplica los encabezados que lee del bloque de [`seguridad.md`](seguridad.md). Las pruebas corren contra una API de verdad, con una base `crm_e2e` aparte. Cada prueba crea su propia empresa, y cualquier error de consola la hace fallar.

**Por qué.**
- `ng serve` no aplica CSP: una política que rompe estilos o scripts solo se notaría en producción.
- Leer los encabezados de la documentación evita tener dos copias que diverjan.
- Una empresa por prueba las hace independientes del orden y de los datos previos.

**Trampas evitadas.**
- Correr las pruebas contra la API de trabajo llenaría esa base de empresas de prueba. La configuración se niega si `CRM_API_URL` apunta al puerto 5207.
- `consoleGuard` no se apaga nunca. Una prueba que provoca un error a propósito lo declara con `allow`, así cualquier otro error sigue contando.
