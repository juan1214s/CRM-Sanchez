/**
 * Contratos de la API para clientes, etiquetas, notas, direcciones y línea de tiempo.
 * Copian CustomerDtos.cs, TagDtos.cs y TimelineDtos.cs del backend; la documentación de cada
 * ruta está en docs/api/clientes.md, etiquetas-y-notas.md y linea-de-tiempo.md de ese repo.
 */

export type CustomerStatus = 'active' | 'blocked';
export type AddressType = 'shipping' | 'billing';

/** Límites que valida la API (Customer.cs, CustomerNote.cs, Tag.cs). Aquí solo avisan antes de enviar. */
export const CUSTOMER_LIMITS = {
  email: 320,
  name: 100,
  phone: 30,
  trackingKeys: 20,
  trackingKey: 50,
  trackingValue: 500,
  noteBody: 5000,
  noteAuthor: 100,
  tagName: 60,
  addressLine: 200,
  city: 100,
  state: 100,
  postalCode: 20,
} as const;

/** Cliente en un listado (CustomerSummaryResponse), con su resumen de compras. */
export interface CustomerSummary {
  id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: CustomerStatus;
  ordersCount: number;
  /** Suma de órdenes paid, shipped y delivered, en la moneda de la empresa. */
  totalSpent: number;
  lastOrderAt: string | null;
  createdAt: string;
}

export interface Address {
  id: number;
  type: AddressType;
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  /** ISO 3166 de dos letras, por ejemplo "CO". */
  country: string;
  isDefault: boolean;
}

export interface Note {
  id: number;
  body: string;
  author: string | null;
  createdAt: string;
}

/** Ficha completa (CustomerDetailResponse). */
export interface CustomerDetail {
  id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  status: CustomerStatus;
  tracking: Record<string, string>;
  addresses: Address[];
  /** Nombres en minúsculas, en orden alfabético. */
  tags: string[];
  /** De la más nueva a la más vieja. */
  notes: Note[];
  marketingConsent: boolean;
  marketingConsentAt: string | null;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Filtros de GET /api/customers. Todos opcionales; se combinan con Y. */
/**
 * Filtros de GET /api/customers, todos opcionales y combinados con Y (docs/api/clientes.md de la
 * API). Los textos son parciales y sin distinguir mayúsculas; las fechas van en ISO 8601 con zona,
 * from incluido y to excluido.
 */
export interface CustomerSearch {
  /** Busca en email, nombre y apellido a la vez. */
  text?: string;
  /** Búsqueda rápida: solo dígitos = id; con "@" = email; si no = apellido. */
  q?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  tag?: string;
  status?: CustomerStatus;
  marketingConsent?: boolean;
  trackingKey?: string;
  trackingValue?: string;
  createdFrom?: string;
  createdTo?: string;
  updatedFrom?: string;
  updatedTo?: string;
  /** Última compra; un cliente sin órdenes no entra en ningún rango. */
  lastOrderFrom?: string;
  lastOrderTo?: string;
  minSpent?: number;
  /** Un cliente sin compras gastó 0, así que entra con cualquier máximo. */
  maxSpent?: number;
  page?: number;
  pageSize?: number;
}

export interface CreateCustomerRequest {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  tracking?: Record<string, string> | null;
}

export interface UpdateCustomerRequest {
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
}

export interface AddAddressRequest {
  type: AddressType;
  line1: string;
  line2?: string | null;
  city: string;
  state?: string | null;
  postalCode?: string | null;
  country: string;
  isDefault: boolean;
}

export interface Tag {
  id: number;
  name: string;
  createdAt: string;
}

/**
 * Evento de la línea de tiempo. `data` cambia según `type`; la tabla de formas está en
 * docs/api/linea-de-tiempo.md de la API y la lee `describeEvent`.
 */
export interface TimelineItem {
  id: number;
  type: string;
  data: Record<string, unknown>;
  createdAt: string;
}
