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
import { DATE_RANGES, toDateRange } from '../../shared/date-range';
import {
  CUSTOMER_DATE_FIELDS,
  EXTRA_FILTER_KEYS,
  extraFilterCount,
  hasAnyFilter,
  toCustomerDateField,
  toCustomerSearch,
} from './customer-filters';
import { LatestOrdersPanel } from './latest-orders-panel';
import { TodayTasksPanel } from './today-tasks-panel';

/** Lo que escribe la persona en el panel "Más filtros", antes de aplicarlo. */
export type ExtraFilters = Record<(typeof EXTRA_FILTER_KEYS)[number], string>;

interface StatusOption {
  label: string;
  value: '' | 'active' | 'blocked';
}

/**
 * Listado de clientes en tarjetas (GET /api/customers), con búsqueda, filtros y paginación.
 * Los filtros son los mismos que los de Órdenes donde aplican: datos sueltos del cliente y rango
 * de fechas (alta, modificación o última compra), más etiqueta, tracking, consentimiento y gasto.
 *
 * Los filtros viven en la URL (`/clientes?text=ana&status=blocked&range=30d&page=2`) y llegan como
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
  readonly maxSpent = input<string>();
  readonly firstName = input<string>();
  readonly lastName = input<string>();
  readonly email = input<string>();
  readonly phone = input<string>();
  readonly consent = input<string>();
  readonly dateField = input<string>();
  readonly range = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly page = input<string>();

  protected readonly search = computed(() =>
    toCustomerSearch({
      text: this.text(),
      status: this.status(),
      tag: this.tag(),
      trackingKey: this.trackingKey(),
      trackingValue: this.trackingValue(),
      minSpent: this.minSpent(),
      maxSpent: this.maxSpent(),
      firstName: this.firstName(),
      lastName: this.lastName(),
      email: this.email(),
      phone: this.phone(),
      consent: this.consent(),
      dateField: this.dateField(),
      range: this.range(),
      from: this.from(),
      to: this.to(),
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
  protected readonly filtered = computed(() => hasAnyFilter(this.search()));
  protected readonly selectedField = computed(() => toCustomerDateField(this.dateField()));
  protected readonly selectedRange = computed(() => toDateRange(this.range()));
  protected readonly dateFields = CUSTOMER_DATE_FIELDS;
  protected readonly ranges = DATE_RANGES;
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
    this.typingTimer = setTimeout(() => this.applyFilters({ text: value.trim() || null }, true), 300);
  }

  protected pickStatus(value: StatusOption['value']): void {
    this.applyFilters({ status: value || null });
  }

  protected pickDateField(field: string): void {
    const value = toCustomerDateField(field);
    this.applyFilters({ dateField: value === 'created' ? null : value });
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
