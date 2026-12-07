import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { toQueryParams } from '../api/paging';
import { CreatedWebhookSubscription, DeliveryStatus, WebhookDelivery, WebhookSubscription } from '../api/webhook-types';

/**
 * Fachada de /api/webhooks: suscripciones y entregas. La API exige sesión de un admin
 * (una suscripción decide a qué URL salen los datos de los clientes) y responde 403 a un
 * member o a una API key.
 */
@Injectable({ providedIn: 'root' })
export class WebhooksApi {
  private readonly http = inject(HttpClient);

  subscriptions(): Observable<WebhookSubscription[]> {
    return this.http.get<WebhookSubscription[]>('/api/webhooks/subscriptions');
  }

  subscribe(url: string, eventTypes: string[]): Observable<CreatedWebhookSubscription> {
    return this.http.post<CreatedWebhookSubscription>('/api/webhooks/subscriptions', { url, eventTypes });
  }

  /** Desactiva la suscripción: deja de recibir eventos, pero su historial de entregas queda. */
  deactivate(id: number): Observable<void> {
    return this.http.delete<void>(`/api/webhooks/subscriptions/${id}`);
  }

  /** Entregas más nuevas primero. La API no pagina: `take` acota (máximo 200). */
  deliveries(status: DeliveryStatus | undefined, take: number): Observable<WebhookDelivery[]> {
    return this.http.get<WebhookDelivery[]>('/api/webhooks/deliveries', { params: toQueryParams({ status, take }) });
  }
}
