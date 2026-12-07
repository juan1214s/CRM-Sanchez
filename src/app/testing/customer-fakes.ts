import { CustomerDetail, CustomerSummary } from '../core/api/customer-types';
import { PagedResult } from '../core/api/paging';

export function fakeSummary(overrides: Partial<CustomerSummary> = {}): CustomerSummary {
  return {
    id: 7,
    email: 'laura@correo.com',
    firstName: 'Laura',
    lastName: 'Gómez',
    status: 'active',
    ordersCount: 3,
    totalSpent: 2480000,
    lastOrderAt: '2026-11-20T15:00:00Z',
    createdAt: '2026-01-10T12:00:00Z',
    ...overrides,
  };
}

export function fakeDetail(overrides: Partial<CustomerDetail> = {}): CustomerDetail {
  return {
    id: 7,
    email: 'laura@correo.com',
    firstName: 'Laura',
    lastName: 'Gómez',
    phone: '+57 300 000 0000',
    status: 'active',
    tracking: { utm_source: 'instagram' },
    addresses: [],
    tags: ['vip'],
    notes: [],
    marketingConsent: false,
    marketingConsentAt: null,
    ordersCount: 3,
    totalSpent: 2480000,
    lastOrderAt: '2026-11-20T15:00:00Z',
    createdAt: '2026-01-10T12:00:00Z',
    updatedAt: '2026-11-20T15:00:00Z',
    ...overrides,
  };
}

export function paged<T>(items: T[], page = 1, pageSize = 20, total = items.length): PagedResult<T> {
  return { items, page, pageSize, total };
}
