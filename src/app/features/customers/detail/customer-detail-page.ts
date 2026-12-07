import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CustomerDetail, Note } from '../../../core/api/customer-types';
import { problemMessage, problemStatus } from '../../../core/api/problem';
import { CustomersApi } from '../../../core/data/customers-api';
import { customerName } from '../../../shared/format/labels';
import { MoneyPipe } from '../../../shared/format/money-pipe';
import { initialsOf } from '../../../shared/initials';
import { AppAlert } from '../../../shared/ui/alert';
import { avatarTone } from '../../../shared/ui/avatar-tone';
import { AppButton } from '../../../shared/ui/button';
import { CustomerAddresses } from './customer-addresses';
import { CustomerConsent } from './customer-consent';
import { CustomerNotes } from './customer-notes';
import { CustomerOrders } from './customer-orders';
import { CustomerProfileForm } from './customer-profile-form';
import { CustomerTags } from './customer-tags';
import { CustomerTasks } from './customer-tasks';
import { CustomerTimeline } from './customer-timeline';
import { CustomerTracking } from './customer-tracking';

type Tab = 'timeline' | 'notes' | 'orders';

/**
 * Ficha de un cliente (GET /api/customers/{id}) con todo lo que se puede hacer sobre él.
 *
 * La página tiene la ficha en un signal; cada bloque recibe la ficha y, cuando cambia algo,
 * emite la ficha nueva que devolvió la API. Así no hay que volver a pedirla entera después de
 * cada acción, y la línea de tiempo se recarga sola porque cambia `updatedAt`.
 */
@Component({
  selector: 'app-customer-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    DatePipe,
    MoneyPipe,
    AppAlert,
    AppButton,
    CustomerTags,
    CustomerProfileForm,
    CustomerTimeline,
    CustomerNotes,
    CustomerOrders,
    CustomerTasks,
    CustomerAddresses,
    CustomerTracking,
    CustomerConsent,
  ],
  templateUrl: './customer-detail-page.html',
})
export class CustomerDetailPage {
  private readonly api = inject(CustomersApi);
  private readonly router = inject(Router);

  /** Parámetro de la ruta `/clientes/:id`. */
  readonly id = input.required<string>();
  /** `?aviso=consentimiento` cuando el alta no pudo guardar el consentimiento. */
  readonly aviso = input<string>();

  protected readonly customerId = computed(() => {
    const id = Number(this.id());
    return Number.isInteger(id) && id > 0 ? id : null;
  });
  private readonly loaded = rxResource({
    params: () => this.customerId() ?? undefined,
    stream: ({ params }) => this.api.get(params),
  });

  /** La ficha vigente: la que llegó de la API o la última que devolvió una acción. */
  protected readonly customer = linkedSignal<CustomerDetail | undefined>(() =>
    this.loaded.hasValue() ? this.loaded.value() : undefined,
  );
  protected readonly notFound = computed(() => this.customerId() === null || problemStatus(this.loaded.error()) === 404);
  protected readonly loadError = computed(() =>
    this.loaded.error() && !this.notFound() ? problemMessage(this.loaded.error(), 'No pudimos cargar el cliente.') : null,
  );
  protected readonly loading = computed(() => this.loaded.isLoading() && !this.customer());

  protected readonly tab = signal<Tab>('timeline');
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'timeline', label: 'Línea de tiempo' },
    { id: 'notes', label: 'Notas' },
    { id: 'orders', label: 'Órdenes' },
  ];
  protected readonly editing = signal(false);
  protected readonly confirmingDelete = signal(false);
  protected readonly busy = signal(false);
  protected readonly actionError = signal<string | null>(null);

  protected readonly name = computed(() => (this.customer() ? customerName(this.customer()!) : ''));
  protected readonly initials = computed(() => {
    const c = this.customer();
    return c ? initialsOf(c.firstName ?? c.email, c.firstName ? c.lastName : null) : '';
  });
  protected readonly tone = computed(() => avatarTone(this.customerId() ?? 0));

  protected replace(customer: CustomerDetail): void {
    this.customer.set(customer);
  }

  protected noteAdded(note: Note): void {
    const c = this.customer();
    if (c) this.customer.set({ ...c, notes: [note, ...c.notes], updatedAt: note.createdAt });
  }

  protected profileSaved(customer: CustomerDetail): void {
    this.customer.set(customer);
    this.editing.set(false);
  }

  /** Bloquear o desbloquear según el estado actual. */
  protected async toggleBlock(): Promise<void> {
    const c = this.customer();
    if (!c) return;
    await this.act(async () => {
      const call = c.status === 'blocked' ? this.api.unblock(c.id) : this.api.block(c.id);
      this.customer.set(await firstValueFrom(call));
    }, 'No pudimos cambiar el estado del cliente.');
  }

  protected async remove(): Promise<void> {
    const c = this.customer();
    if (!c) return;
    await this.act(async () => {
      await firstValueFrom(this.api.delete(c.id));
      await this.router.navigateByUrl('/clientes');
    }, 'No pudimos eliminar el cliente.');
  }

  private async act(work: () => Promise<void>, fallback: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);
    try {
      await work();
    } catch (error) {
      this.actionError.set(problemMessage(error, fallback));
    } finally {
      this.busy.set(false);
      this.confirmingDelete.set(false);
    }
  }
}
