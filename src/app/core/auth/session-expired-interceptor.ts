import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthSession } from './auth-session';

/**
 * Si la API responde 401 a una petición de /api, la sesión dejó de servir: venció, se cambió la
 * contraseña en otro navegador o un admin quitó el acceso. Se olvida la sesión y se lleva al
 * login, recordando la pantalla actual para volver después.
 *
 * GET /api/me queda fuera: ahí un 401 es la respuesta normal de "no hay sesión" y la maneja
 * AuthSession. Las rutas /auth tampoco: un 401 en el login es "credenciales incorrectas".
 */
export const sessionExpiredInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(AuthSession);
  const router = inject(Router);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && isSessionRoute(request.url)) {
        session.forget();
        const returnUrl = router.url;
        void router.navigate(['/login'], { queryParams: { returnUrl, expirada: 1 } });
      }
      return throwError(() => error);
    }),
  );
};

function isSessionRoute(url: string): boolean {
  return url.startsWith('/api/') && url !== '/api/me';
}
