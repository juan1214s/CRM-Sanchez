import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/api/problem';
import {
  CreatedWebhookSubscription,
  DeliveryStatus,
  WEBHOOK_EVENT_TYPES,
  WEBHOOK_LIMITS,
  WebhookSubscription,
} from '../../core/api/webhook-types';
import { WebhooksApi } from '../../core/data/webhooks-api';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';
import { OneTimeSecret } from '../../shared/ui/one-time-secret';
import { webhookUrlProblem } from './webhook-url';

const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  pending: 'Pendiente',
  delivered: 'Entregada',
  failed: 'Fallida',
};

const DELIVERY_STATUS_TONE: Record<DeliveryStatus, string> = {
  pending: 'bg-warn-soft text-warn',
  delivered: 'bg-ok-soft text-ok',
  failed: 'bg-danger-soft text-danger',
};

/**
 * Webhooks de la empresa: suscripciones (crear y desactivar) y las últimas entregas.
 *
 * Una suscripción avisa a una URL `https` cada vez que pasa uno de los eventos elegidos. Cada
 * aviso va firmado con el secreto de la suscripción (HMAC-SHA256), que se muestra una sola vez
 * al crearla. La explicación de cómo verificar la firma está en docs/api/webhooks.md de la API.
 */
@Component({
  selector: 'app-webhooks-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, AppAlert, AppButton, AppField, AppLabel, OneTimeSecret],
  templateUrl: './webhooks-page.html',
})
export class WebhooksPage {
  private readonly api = inject(WebhooksApi);

  protected readonly subscriptions = rxResource({ stream: () => this.api.subscriptions() });
  protected readonly active = computed(() => (this.subscriptions.hasValue() ? this.subscriptions.value().filter((s) => s.active) : []));
  protected readonly inactive = computed(() => (this.subscriptions.hasValue() ? this.subscriptions.value().filter((s) => !s.active) : []));
  private readonly urlById = computed(
    () => new Map((this.subscriptions.hasValue() ? this.subscriptions.value() : []).map((s) => [s.id, s.url])),
  );

  protected readonly deliveryFilter = signal<DeliveryStatus | undefined>(undefined);
  protected readonly deliveries = rxResource({
    params: () => ({ status: this.deliveryFilter() }),
    stream: ({ params }) => this.api.deliveries(params.status, WEBHOOK_LIMITS.deliveriesTake),
  });
  /** Leer `value()` de un resource con error lanza una excepción; por eso se pasa por hasValue. */
  protected readonly deliveryList = computed(() => (this.deliveries.hasValue() ? this.deliveries.value() : []));

  protected readonly eventTypes = WEBHOOK_EVENT_TYPES;
  protected readonly urlMax = WEBHOOK_LIMITS.url;
  protected readonly statusLabel = DELIVERY_STATUS_LABEL;
  protected readonly statusTone = DELIVERY_STATUS_TONE;
  protected readonly filters: { label: string; value: DeliveryStatus | undefined }[] = [
    { label: 'Todas', value: undefined },
    { label: 'Pendientes', value: 'pending' },
    { label: 'Entregadas', value: 'delivered' },
    { label: 'Fallidas', value: 'failed' },
  ];

  protected readonly showForm = signal(false);
  protected readonly url = signal('');
  protected readonly allEvents = signal(false);
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly saving = signal(false);
  protected readonly created = signal<CreatedWebhookSubscription | null>(null);
  protected readonly confirming = signal<WebhookSubscription | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected subscriptionUrl(id: number): string {
    return this.urlById().get(id) ?? `Suscripción #${id}`;
  }

  /** La respuesta del receptor es texto ajeno: se recorta y se muestra como texto. */
  protected shortBody(body: string | null): string {
    if (!body) return '';
    return body.length > 160 ? `${body.slice(0, 160)}…` : body;
  }

  protected toggleEvent(type: string, checked: boolean): void {
    this.chosen.update((set) => {
      const next = new Set(set);
      if (checked) next.add(type);
      else next.delete(type);
      return next;
    });
  }

  protected async create(): Promise<void> {
    if (this.saving()) return;
    const problem = webhookUrlProblem(this.url());
    if (problem) return this.error.set(problem);
    const eventTypes = this.allEvents() ? ['*'] : [...this.chosen()];
    if (eventTypes.length === 0) return this.error.set('Elige al menos un evento.');

    this.saving.set(true);
    this.error.set(null);
    try {
      this.created.set(await firstValueFrom(this.api.subscribe(this.url().trim(), eventTypes)));
      this.url.set('');
      this.allEvents.set(false);
      this.chosen.set(new Set());
      this.showForm.set(false);
      this.subscriptions.reload();
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos crear la suscripción.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async deactivate(subscription: WebhookSubscription): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.deactivate(subscription.id));
      this.subscriptions.reload();
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos desactivar la suscripción.'));
    } finally {
      this.busy.set(false);
      this.confirming.set(null);
    }
  }
}
