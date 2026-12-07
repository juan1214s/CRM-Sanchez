import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AddAddressRequest,
  Address,
  CreateCustomerRequest,
  CustomerDetail,
  CustomerSearch,
  CustomerSummary,
  Note,
  Tag,
  TimelineItem,
  UpdateCustomerRequest,
} from '../api/customer-types';
import { OrderSummary } from '../api/order-types';
import { PagedResult, toQueryParams } from '../api/paging';

/**
 * Fachada de las rutas de clientes (/api/customers, /api/tags). Las pantallas nunca arman
 * URLs: si una ruta cambia en la API, cambia solo aquí.
 *
 * Devuelve Observables fríos: nada sale hasta que alguien se suscribe (un rxResource o un
 * firstValueFrom en una acción).
 */
@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/customers';

  list(search: CustomerSearch): Observable<PagedResult<CustomerSummary>> {
    return this.http.get<PagedResult<CustomerSummary>>(this.base, { params: toQueryParams(search) });
  }

  get(id: number): Observable<CustomerDetail> {
    return this.http.get<CustomerDetail>(`${this.base}/${id}`);
  }

  create(request: CreateCustomerRequest): Observable<CustomerDetail> {
    return this.http.post<CustomerDetail>(this.base, request);
  }

  update(id: number, request: UpdateCustomerRequest): Observable<CustomerDetail> {
    return this.http.put<CustomerDetail>(`${this.base}/${id}`, request);
  }

  /** Borrado lógico: el cliente deja de aparecer, pero su historia queda en la base. */
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  /** Reemplaza el tracking completo: los pares que no se envían se borran. */
  replaceTracking(id: number, tracking: Record<string, string>): Observable<CustomerDetail> {
    return this.http.put<CustomerDetail>(`${this.base}/${id}/tracking`, { tracking });
  }

  setConsent(id: number, marketingConsent: boolean): Observable<CustomerDetail> {
    return this.http.put<CustomerDetail>(`${this.base}/${id}/consent`, { marketingConsent });
  }

  block(id: number): Observable<CustomerDetail> {
    return this.http.post<CustomerDetail>(`${this.base}/${id}/block`, null);
  }

  unblock(id: number): Observable<CustomerDetail> {
    return this.http.post<CustomerDetail>(`${this.base}/${id}/unblock`, null);
  }

  addAddress(id: number, request: AddAddressRequest): Observable<Address> {
    return this.http.post<Address>(`${this.base}/${id}/addresses`, request);
  }

  addNote(id: number, body: string, author: string | null): Observable<Note> {
    return this.http.post<Note>(`${this.base}/${id}/notes`, { body, author });
  }

  /** Devuelve las etiquetas del cliente después del cambio. */
  addTag(id: number, name: string): Observable<string[]> {
    return this.http.post<string[]>(`${this.base}/${id}/tags`, { name });
  }

  /** Responde 204 sin cuerpo. El nombre va codificado en la URL: puede traer espacios o "/". */
  removeTag(id: number, name: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}/tags/${encodeURIComponent(name)}`);
  }

  timeline(id: number, page: number, pageSize = 20): Observable<PagedResult<TimelineItem>> {
    return this.http.get<PagedResult<TimelineItem>>(`${this.base}/${id}/timeline`, {
      params: toQueryParams({ page, pageSize }),
    });
  }

  orders(id: number, page = 1, pageSize = 20): Observable<PagedResult<OrderSummary>> {
    return this.http.get<PagedResult<OrderSummary>>(`${this.base}/${id}/orders`, {
      params: toQueryParams({ page, pageSize }),
    });
  }

  /** Etiquetas de la empresa, para el filtro del listado. */
  tags(): Observable<Tag[]> {
    return this.http.get<Tag[]>('/api/tags');
  }
}
