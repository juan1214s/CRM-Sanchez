import { TimelineItem } from '../../core/api/customer-types';
import { OrderStatus } from '../../core/api/order-types';
import { formatMoney } from '../../shared/format/money-pipe';
import { ORDER_STATUS_LABEL } from '../../shared/format/labels';

export type EventTone = 'order' | 'task' | 'note' | 'neutral' | 'alert';

export interface EventView {
  title: string;
  detail: string;
  tone: EventTone;
}

/**
 * Convierte un evento de la línea de tiempo en un título y un detalle legibles.
 *
 * `data` viene de la base y su forma depende del tipo (docs/api/linea-de-tiempo.md de la API).
 * Se lee con cuidado: un campo que falta o trae otro tipo no rompe la pantalla, solo se omite.
 * Un tipo nuevo que este front aún no conoce se muestra con su nombre técnico.
 *
 * Todo lo que sale de aquí se interpola como texto en la plantilla, nunca como HTML: una nota
 * con "<script>" se ve tal cual.
 */
export function describeEvent(item: TimelineItem): EventView {
  const d = item.data ?? {};
  const text = (key: string) => (typeof d[key] === 'string' ? (d[key] as string) : '');
  const money = () =>
    typeof d['total'] === 'number' && text('currency') ? formatMoney(d['total'] as number, text('currency')) : '';
  const status = (key: string) => ORDER_STATUS_LABEL[text(key) as OrderStatus]?.toLowerCase() ?? text(key);

  switch (item.type) {
    case 'customer.created':
      return { title: 'Cliente creado', detail: text('email'), tone: 'neutral' };
    case 'customer.updated':
      return { title: 'Datos actualizados', detail: 'Nombre, apellido o teléfono', tone: 'neutral' };
    case 'customer.tracking_updated':
      return { title: 'Origen actualizado', detail: trackingSummary(d['tracking']), tone: 'neutral' };
    case 'customer.address_added':
      return {
        title: 'Dirección agregada',
        detail: [text('type') === 'billing' ? 'Facturación' : 'Envío', text('city'), text('country')].filter(Boolean).join(' · '),
        tone: 'neutral',
      };
    case 'customer.note_added':
      return { title: 'Nota agregada', detail: quote(text('body'), text('author')), tone: 'note' };
    case 'customer.tag_added':
      return { title: 'Etiqueta agregada', detail: text('tag'), tone: 'neutral' };
    case 'customer.tag_removed':
      return { title: 'Etiqueta quitada', detail: text('tag'), tone: 'neutral' };
    case 'customer.blocked':
      return { title: 'Cliente bloqueado', detail: '', tone: 'alert' };
    case 'customer.unblocked':
      return { title: 'Cliente desbloqueado', detail: '', tone: 'neutral' };
    case 'customer.deleted':
      return { title: 'Cliente eliminado', detail: text('email'), tone: 'alert' };
    case 'customer.consent_changed':
      return {
        title: 'Consentimiento actualizado',
        detail: d['to'] === true ? 'Acepta recibir marketing' : 'No acepta recibir marketing',
        tone: 'neutral',
      };
    case 'task.created':
      return {
        title: 'Tarea creada',
        detail: [text('title'), text('assignedTo')].filter(Boolean).join(' · '),
        tone: 'task',
      };
    case 'task.completed':
      return { title: 'Tarea completada', detail: text('title'), tone: 'task' };
    case 'order.created':
      return {
        title: `Orden ${status('status') || 'registrada'}`,
        detail: [text('externalId'), money()].filter(Boolean).join(' · '),
        tone: 'order',
      };
    case 'order.status_changed':
      return {
        title: 'Orden actualizada',
        detail: `${text('externalId')}: de ${status('from')} a ${status('to')}`,
        tone: 'order',
      };
    default:
      return { title: item.type, detail: '', tone: 'neutral' };
  }
}

/** Clase del punto de color de cada tono en la línea de tiempo. */
export const EVENT_DOT: Record<EventTone, string> = {
  order: 'bg-accent',
  task: 'bg-[#3f51b5]',
  note: 'bg-ok',
  alert: 'bg-danger',
  neutral: 'bg-[#a8998f]',
};

function quote(body: string, author: string): string {
  if (!body) return '';
  const short = body.length > 140 ? `${body.slice(0, 140)}…` : body;
  return author ? `“${short}” · ${author}` : `“${short}”`;
}

function trackingSummary(tracking: unknown): string {
  if (typeof tracking !== 'object' || tracking === null) return '';
  return Object.entries(tracking)
    .filter(([, value]) => typeof value === 'string')
    .map(([key, value]) => `${key} = ${value}`)
    .join(' · ');
}
