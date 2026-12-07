import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { PagedResult } from '../../../core/api/paging';
import { TimelineItem } from '../../../core/api/customer-types';
import { CustomersApi } from '../../../core/data/customers-api';
import { describeEvent, EVENT_DOT } from '../timeline-events';

const PAGE_SIZE = 20;

/**
 * Línea de tiempo del cliente (GET /api/customers/{id}/timeline), de lo más nuevo a lo más
 * viejo, con "Ver más" que agrega la página siguiente debajo.
 *
 * `version` es el updatedAt de la ficha: cuando cambia (alguien agregó una nota, una etiqueta…)
 * la lista vuelve a la página 1 para mostrar el evento nuevo arriba.
 */
@Component({
  selector: 'app-customer-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe],
  templateUrl: './customer-timeline.html',
})
export class CustomerTimeline {
  private readonly api = inject(CustomersApi);

  readonly customerId = input.required<number>();
  readonly version = input<string>('');

  /** Vuelve a 1 cada vez que cambia el cliente o su versión. */
  protected readonly page = linkedSignal(() => {
    this.customerId();
    this.version();
    return 1;
  });
  protected readonly events = rxResource({
    params: () => ({ id: this.customerId(), page: this.page(), version: this.version() }),
    stream: ({ params }) => this.api.timeline(params.id, params.page, PAGE_SIZE),
  });

  /** Páginas acumuladas: la 1 reemplaza todo; las siguientes se agregan al final. */
  protected readonly items = linkedSignal<PagedResult<TimelineItem> | undefined, TimelineItem[]>({
    source: () => (this.events.hasValue() ? this.events.value() : undefined),
    computation: (result, previous) => {
      if (!result) return previous?.value ?? [];
      return result.page === 1 ? result.items : [...(previous?.value ?? []), ...result.items];
    },
  });
  protected readonly hasMore = computed(() => {
    const r = this.events.hasValue() ? this.events.value() : undefined;
    return !!r && r.page * r.pageSize < r.total;
  });
  protected readonly dot = EVENT_DOT;
  protected readonly describe = describeEvent;
}
