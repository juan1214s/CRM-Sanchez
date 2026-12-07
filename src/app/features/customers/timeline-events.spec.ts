import { TimelineItem } from '../../core/api/customer-types';
import { describeEvent } from './timeline-events';

const event = (type: string, data: Record<string, unknown>): TimelineItem => ({ id: 1, type, data, createdAt: '2026-11-20T15:00:00Z' });

describe('describeEvent', () => {
  it('describe una orden nueva con su estado y total', () => {
    const view = describeEvent(event('order.created', { externalId: 'TA-1042', status: 'paid', currency: 'COP', total: 420000 }));
    expect(view).toEqual({ title: 'Orden pagada', detail: 'TA-1042 · $ 420.000', tone: 'order' });
  });

  it('describe un cambio de estado de orden en español', () => {
    const view = describeEvent(event('order.status_changed', { externalId: 'TA-1042', from: 'paid', to: 'shipped' }));
    expect(view.detail).toBe('TA-1042: de pagada a enviada');
  });

  it('acorta las notas largas y agrega el autor', () => {
    const view = describeEvent(event('customer.note_added', { body: 'x'.repeat(200), author: 'ana@aurora.com' }));
    expect(view.detail.length).toBeLessThan(170);
    expect(view.detail).toContain('· ana@aurora.com');
  });

  it('resume el tracking como pares', () => {
    const view = describeEvent(event('customer.tracking_updated', { tracking: { utm_source: 'ig', utm_campaign: 'navidad' } }));
    expect(view.detail).toBe('utm_source = ig · utm_campaign = navidad');
  });

  it('no se rompe si data trae campos de otro tipo o faltan', () => {
    const view = describeEvent(event('order.created', { externalId: 42, total: 'mucho' }));
    expect(view).toEqual({ title: 'Orden registrada', detail: '', tone: 'order' });
  });

  it('muestra el nombre técnico de un tipo que aún no conoce', () => {
    expect(describeEvent(event('customer.merged', {})).title).toBe('customer.merged');
  });
});
