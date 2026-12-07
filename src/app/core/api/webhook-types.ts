/** Contratos de la API para webhooks (WebhookDtos.cs; docs/api/webhooks.md de la API). */

export type DeliveryStatus = 'pending' | 'delivered' | 'failed';

export const WEBHOOK_LIMITS = { url: 2000, deliveriesTake: 50 } as const;

/**
 * Tipos de evento que la API puede avisar (docs/api/linea-de-tiempo.md). `*` es "todos".
 * La API acepta cualquier tipo con formato `área.acción`; esta lista es la que ofrece el formulario.
 */
export const WEBHOOK_EVENT_TYPES = [
  'customer.created',
  'customer.updated',
  'customer.deleted',
  'customer.blocked',
  'customer.unblocked',
  'customer.tag_added',
  'customer.tag_removed',
  'customer.note_added',
  'customer.address_added',
  'customer.tracking_updated',
  'customer.consent_changed',
  'order.created',
  'order.status_changed',
  'task.created',
  'task.completed',
] as const;

export interface WebhookSubscription {
  id: number;
  url: string;
  eventTypes: string[];
  active: boolean;
  createdAt: string;
}

/** Suscripción recién creada. `secret` (whsec_…) solo aparece en esta respuesta. */
export interface CreatedWebhookSubscription {
  id: number;
  url: string;
  eventTypes: string[];
  secret: string;
  createdAt: string;
}

export interface WebhookDelivery {
  id: number;
  eventId: number;
  eventType: string;
  subscriptionId: number;
  status: DeliveryStatus;
  attempt: number;
  responseCode: number | null;
  /** Lo que respondió el receptor: texto ajeno, se muestra recortado y como texto. */
  responseBody: string | null;
  attemptedAt: string | null;
  nextRetryAt: string | null;
  createdAt: string;
}
