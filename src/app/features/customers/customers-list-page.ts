import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnDestroy } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { CustomerSummary } from '../../core/api/customer-types';
import { pageCount } from '../../core/api/paging';
import { problemMessage } from '../../core/api/problem';
import { CustomersApi } from '../../core/data/customers-api';
import { customerName } from '../../shared/format/labels';
import { MoneyPipe } from '../../shared/format/money-pipe';
import { initialsOf } from '../../shared/initials';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';
import { avatarTone } from '../../shared/ui/avatar-tone';
import { extraFilterCount, toCustomerSearch } from './customer-filters';
import { LatestOrdersPanel } from './latest-orders-panel';
import { TodayTasksPanel } from './today-tasks-panel';

interface StatusOption {
  label: string;
  value: '' | 'active' | 'blocked';
}

/**
 * Listado de clientes en tarjetas (GET /api/customers), con búsqueda, filtros y paginación.
 *
 * Los filtros viven en la URL (`/clientes?text=ana&status=blocked&page=2`) y llegan como
 * inputs gracias a withComponentInputBinding. Cambiar un filtro es navegar: así sobreviven a
 * una recarga, el botón "atrás" funciona y un enlace se puede compartir con el equipo.
 */
@Component({
  selector: 'app-customers-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, MoneyPipe, AppAlert, AppButton, AppField, AppLabel, TodayTasksPanel, LatestOrdersPanel],
  templateUrl: './customers-list-page.html',
})
export class CustomersListPage implements OnDestroy {
  private readonly api = inject(CustomersApi);
  private readonly router = inject(Router);

  // Query params de la URL.
  readonly text = input<string>();
  readonly status = input<string>();
  readonly tag = input<string>();
  readonly trackingKey = input<string>();
  readonly trackingValue = input<string>();
  readonly minSpent = input<string>();
  readonly page = input<string>();

  protected readonly search = computed(() =>
    toCustomerSearch({
      text: this.text(),
      status: this.status(),
      tag: this.tag(),
      trackingKey: this.trackingKey(),
      trackingValue: this.trackingValue(),
      minSpent: this.minSpent(),
      page: this.page(),
    }),
  );

  protected readonly customers = rxResource({
    params: () => this.search(),
    stream: ({ params }) => this.api.list(params),
  });
  private readonly tags = rxResource({ stream: () => this.api.tags() });
  /** Si las etiquetas no cargan, el filtro queda en "Cualquiera" en vez de romper la pantalla. */
  protected readonly tagList = computed(() => (this.tags.hasValue() ? this.tags.value() : []));

  protected readonly result = computed(() => (this.customers.hasValue() ? this.customers.value() : null));
  protected readonly pages = computed(() => (this.result() ? pageCount(this.result()!) : 1));
  protected readonly error = computed(() =>
    this.customers.error() ? problemMessage(this.customers.error(), 'No pudimos cargar los clientes.') : null,
  );
  protected readonly extraCount = computed(() => extraFilterCount(this.search()));
  /** El panel arranca abierto si la URL ya trae alguno de sus filtros. */
  protected readonly filtersOpen = linkedSignal(() => this.extraCount() > 0);
  /** Lo que la persona escribe en el buscador, antes de que se aplique a la URL. */
  protected readonly draft = linkedSignal(() => this.text() ?? '');

  protected readonly statusOptions: StatusOption[] = [
    { label: 'Todos', value: '' },
    { label: 'Activos', value: 'active' },
    { label: 'Bloqueados', value: 'blocked' },
  ];

  private typingTimer: ReturnType<typeof setTimeout> | undefined;

  protected name = customerName;
  protected initials = (c: CustomerSummary) => initialsOf(c.firstName ?? c.email, c.firstName ? c.lastName : null);
  protected tone = (c: CustomerSummary) => avatarTone(c.id);

  /** Busca 300 ms después de la última tecla, para no pedir a la API una página por letra. */
  protected onType(value: string): void {
    this.draft.set(value);
    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.applyFilters({ text: value || null }, true), 300);
  }

  protected pickStatus(value: StatusOption['value']): void {
    this.applyFilters({ status: value || null });
  }

  protected applyExtra(tag: string, trackingKey: string, trackingValue: string, minSpent: string): void {
    this.applyFilters({
      tag: tag || null,
      trackingKey: trackingKey.trim() || null,
      trackingValue: trackingValue.trim() || null,
      minSpent: minSpent.trim() || null,
    });
  }

  protected clearExtra(): void {
    this.applyFilters({ tag: null, trackingKey: null, trackingValue: null, minSpent: null });
  }

  protected goToPage(page: number): void {
    void this.router.navigate([], { queryParams: { page }, queryParamsHandling: 'merge' });
  }

  ngOnDestroy(): void {
    clearTimeout(this.typingTimer);
  }

  /**
   * Cambia filtros en la URL y vuelve a la página 1 (la página 3 de un filtro no tiene sentido
   * en otro). `replaceUrl` al escribir evita llenar el historial con una entrada por letra.
   */
  private applyFilters(changes: Record<string, string | null>, replaceUrl = false): void {
    void this.router.navigate([], {
      queryParams: { ...changes, page: null },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
