import { inject, Injectable, Signal, signal, untracked, WritableSignal } from '@angular/core';
import { AuthSession } from '../auth/auth-session';
import { CustomersApi } from './customers-api';

/** Nombre de un cliente mientras se resuelve (`null`), resuelto, o `deleted` si ya no existe. */
export type CustomerNameState = string | null | { deleted: true };

/**
 * Caché en memoria de nombres de cliente para Tareas y Órdenes, cuyas respuestas solo traen
 * `customerId`.
 *
 * Cada cliente se pide una sola vez (GET /api/customers/{id}) y todas las filas que lo muestran
 * leen el mismo signal. Un 404 (cliente borrado) queda como `deleted`; un error de red no se
 * recuerda, para volver a intentarlo la próxima vez.
 *
 * La caché pertenece a una empresa. Cerrar sesión no recarga la página, así que si después entra
 * alguien de otra empresa en la misma pestaña, la caché se vacía antes de responder: los ids son
 * globales y, sin esto, el cliente 7 de la empresa anterior aparecería con su nombre. Nada se
 * guarda en el navegador (docs/seguridad.md).
 */
@Injectable({ providedIn: 'root' })
export class CustomerNames {
  private readonly api = inject(CustomersApi);
  private readonly session = inject(AuthSession);
  private readonly cache = new Map<number, WritableSignal<CustomerNameState>>();
  private owner: number | undefined;

  name(id: number): Signal<CustomerNameState> {
    this.ensureOwner();
    let entry = this.cache.get(id);
    if (!entry) {
      const created = signal<CustomerNameState>(null);
      entry = created;
      this.cache.set(id, created);
      this.api.get(id).subscribe({
        next: (c) => created.set([c.firstName, c.lastName].filter((p) => p && p.trim()).join(' ') || c.email),
        error: (error: { status?: number }) => {
          if (error?.status === 404) created.set({ deleted: true });
          else if (this.cache.get(id) === created) this.cache.delete(id);
        },
      });
    }
    return entry.asReadonly();
  }

  private ensureOwner(): void {
    const accountId = untracked(() => this.session.account()?.accountId);
    if (accountId !== this.owner) {
      this.cache.clear();
      this.owner = accountId;
    }
  }
}
