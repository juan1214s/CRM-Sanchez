import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnDestroy } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ORDER_STATUSES, OrderStatus } from '../../core/api/order-types';
import { pageCount } from '../../core/api/paging';
import { problemMessage } from '../../core/api/problem';
import { OrdersApi } from '../../core/data/orders-api';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '../../shared/format/labels';
import { MoneyPipe } from '../../shared/format/money-pipe';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';
import { DATE_RANGES, toDateRange } from '../../shared/date-range';
import {
  DateField,
  EXTRA_FILTER_KEYS,
  extraFilterCount,
  hasAnyFilter,
  toDateField,
  toOrderSearch,
  toStatuses,
} from './order-filters';

/** Lo que escribe la persona en el panel "Más filtros", antes de aplicarlo. */
export type ExtraFilters = Record<(typeof EXTRA_FILTER_KEYS)[number], string>;

/**
 * Listado de órdenes de la empresa (GET /api/orders), de la más nueva a la más vieja, con
 * búsqueda rápida, estados, rango de fechas, filtros por orden y por cliente, y paginación.
 *
 * Los filtros viven en la URL (`/ordenes?status=paid,shipped&range=7d&lastName=gómez&page=2`)
 * y llegan como inputs gracias a withComponentInputBinding. Cambiar un filtro es navegar: así
 * sobreviven a una recarga, el botón "atrás" funciona y un enlace se puede compartir.
 *
 * El nombre y el email del cliente vienen en cada orden: no hay una petición por fila.
 * Las órdenes las crea la tienda con su API key; aquí solo se consultan.
 */
@Component({
  selector: 'app-orders-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MoneyPipe, AppAlert, AppButton, AppField, AppLabel],
  templateUrl: './orders-page.html',
})
export class OrdersPage implements OnDestroy {
  private readonly api = inject(OrdersApi);
  private readonly router = inject(Router);

  // Query params de la URL.
  readonly q = input<string>();
  readonly status = input<string>();
  readonly dateField = input<string>();
  readonly range = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly externalId = input<string>();
  readonly paymentReference = input<string>();
  readonly firstName = input<string>();
  readonly lastName = input<string>();
  readonly email = input<string>();
  readonly phone = input<string>();
  readonly page = input<string>();

  protected readonly search = computed(() =>
    toOrderSearch({
      q: this.q(),
      status: this.status(),
      dateField: this.dateField(),
      range: this.range(),
      from: this.from(),
      to: this.to(),
      externalId: this.externalId(),
      paymentReference: this.paymentReference(),
      firstName: this.firstName(),
      lastName: this.lastName(),
      email: this.email(),
      phone: this.phone(),
      page: this.page(),
    }),
  );

  protected readonly orders = rxResource({
    params: () => this.search(),
    stream: ({ params }) => this.api.list(params),
  });
  protected readonly pages = computed(() => (this.orders.hasValue() ? pageCount(this.orders.value()) : 1));
  protected readonly error = computed(() =>
    this.orders.error() ? problemMessage(this.orders.error(), 'No pudimos cargar las órdenes.') : null,
  );

  protected readonly selectedStatuses = computed(() => toStatuses(this.status()));
  protected readonly selectedField = computed(() => toDateField(this.dateField()));
  protected readonly selectedRange = computed(() => toDateRange(this.range()));
  protected readonly currentPage = computed(() => this.search().page ?? 1);
  protected readonly extraCount = computed(() => extraFilterCount(this.search()));
  protected readonly filtered = computed(() => hasAnyFilter(this.search()));
  /** El panel arranca abierto si la URL ya trae alguno de sus filtros. */
  protected readonly filtersOpen = linkedSignal(() => this.extraCount() > 0);
  /** Lo que la persona escribe en el buscador, antes de que se aplique a la URL. */
  protected readonly draft = linkedSignal(() => this.q() ?? '');

  protected readonly statuses = ORDER_STATUSES;
  protected readonly ranges = DATE_RANGES;
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly tone = ORDER_STATUS_TONE;

  private typingTimer: ReturnType<typeof setTimeout> | undefined;

  /** Busca 300 ms después de la última tecla, para no pedir a la API una página por letra. */
  protected onType(value: string): void {
    this.draft.set(value);
    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.applyFilters({ q: value.trim() || null }, true), 300);
  }

  /** "Todas" quita el filtro; cualquier otro estado se suma o se quita de la selección. */
  protected toggleStatus(status: OrderStatus | null): void {
    const current = this.selectedStatuses();
    const next = status === null ? [] : current.includes(status) ? current.filter((s) => s !== status) : [...current, status];
    this.applyFilters({ status: next.length > 0 ? toStatuses(next.join(',')).join(',') : null });
  }

  protected pickDateField(field: string): void {
    const value: DateField = toDateField(field);
    this.applyFilters({ dateField: value === 'placed' ? null : value });
  }

  /** Al salir de "Personalizado" se borran sus días, para no dejar parámetros sin efecto en la URL. */
  protected pickRange(value: string): void {
    const range = toDateRange(value) ?? null;
    this.applyFilters(range === 'custom' ? { range } : { range, from: null, to: null });
  }

  protected pickDays(from: string, to: string): void {
    this.applyFilters({ range: 'custom', from: from || null, to: to || null });
  }

  protected applyExtra(values: ExtraFilters): void {
    this.applyFilters(Object.fromEntries(EXTRA_FILTER_KEYS.map((key) => [key, values[key].trim() || null])));
  }

  protected clearExtra(): void {
    this.applyFilters(Object.fromEntries(EXTRA_FILTER_KEYS.map((key) => [key, null])));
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
