# CRM Sánchez (dashboard)

Front en Angular 22 + Tailwind v4 del CRM multiempresa. La API vive en otro repositorio
(`C:\Users\juan1\Desktop\crm-multiempresa`) y su documentación de rutas está en `docs/api` de ese repo.

Diseño aprobado: opción C ("cálido, tarjetas y navegación superior"), lienzo en
https://claude.ai/artifact/R3xzWcxeimW1bynNzxS6hf

## Reglas
- No avanzar de parte hasta que `npm run verify` pase (lint, check:security, pruebas, build, audit).
- Nada de `innerHTML`, `bypassSecurityTrust`, `style="…"`, estilos de componente ni guardar datos en el
  almacenamiento del navegador. Razones en `docs/seguridad.md`.
- Cada decisión no obvia va en `docs/decisiones.md`; cada servicio y componente público lleva un comentario
  que explica el porqué.
- Las rutas del front no empiezan por `/api` ni `/auth` (los atiende la API).

## Desarrollo local
- API en `http://localhost:5207` (en esta máquina, base `crm` del contenedor `mi-postgres-local`).
- El listado de clientes usa `ordersCount`, `totalSpent` y `lastOrderAt` del listado, que están en la rama
  `feature/resumen-de-gasto-en-clientes` de la API (con push, sin merge a `main` todavía).
- Webhooks como sección solo de admin depende de la rama `feature/webhooks-solo-admin` de la API (sin merge a `main` todavía).
- `npm start` levanta el front en `http://localhost:4200` con `proxy.conf.mjs` (`CRM_API_URL` cambia la API).
- Pruebas de punta a punta: `npm run e2e` contra una API en otro puerto y la base `crm_e2e` (ver `e2e/README.md`).

## Progreso
- [x] Parte 1. Base y acceso: proyecto, estilos, barra superior, login, aceptar invitación, mi cuenta
- [x] Parte 2. Clientes: listado con filtros, alta y ficha completa
- [x] Parte 3. Operación: tareas y órdenes
- [x] Parte 4. Administración: webhooks, equipo y API keys
- [x] Parte 5. Pruebas de punta a punta (Playwright) contra la API local y cierre de documentación (`e2e/README.md`)
