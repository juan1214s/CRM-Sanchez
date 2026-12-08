/**
 * Rangos de fecha de los filtros (Órdenes y Clientes). La URL guarda el rango (`range=today`)
 * y no las fechas, así que un enlace compartido significa "hoy" el día en que se abre.
 *
 * Se calculan en la hora local de quien mira ("hoy" es su hoy) y se mandan como
 * `[desde, hasta)` en ISO 8601 con su zona; la API compara el instante. Ver docs/decisiones.md.
 */
export type DateRange = 'today' | '7d' | '30d' | 'month' | 'custom';

export const DATE_RANGES: { value: DateRange; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: '30d', label: 'Últimos 30 días' },
  { value: 'month', label: 'Este mes' },
  { value: 'custom', label: 'Personalizado' },
];

export function toDateRange(value: string | undefined): DateRange | undefined {
  return DATE_RANGES.some((r) => r.value === value) ? (value as DateRange) : undefined;
}

/**
 * Rango [from, to) para la API, o undefined si no hay uno válido. En `custom`, `from` y `to` son
 * días `YYYY-MM-DD` y el último cuenta entero; un extremo solo vale, uno invertido o inválido no.
 */
export function dateRangeBounds(
  range: string | undefined,
  fromDay: string | undefined,
  toDay: string | undefined,
  now = new Date(),
): { from?: string; to?: string } | undefined {
  const today = startOfDay(now);
  switch (toDateRange(range)) {
    case 'today':
      return span(today, addDays(today, 1));
    case '7d':
      return span(addDays(today, -6), addDays(today, 1));
    case '30d':
      return span(addDays(today, -29), addDays(today, 1));
    case 'month':
      return span(new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 1));
    case 'custom': {
      const from = parseDay(fromDay);
      const last = parseDay(toDay);
      // El último día cuenta entero: el límite excluido es el día siguiente a las 00:00.
      const to = last ? addDays(last, 1) : undefined;
      if (!from && !to) return undefined;
      if (from && to && from >= to) return undefined;
      return { from: from ? toLocalIso(from) : undefined, to: to ? toLocalIso(to) : undefined };
    }
    default:
      return undefined;
  }
}

/** `YYYY-MM-DD` como medianoche local; null si no es una fecha real (por ejemplo 2026-02-30). */
export function parseDay(value: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const date = new Date(year, month, day);
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? date : null;
}

/** Fecha local como `2026-12-01T00:00:00-05:00`: el instante exacto y la zona de quien mira. */
export function toLocalIso(date: Date): string {
  const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`
  );
}

function span(from: Date, to: Date): { from: string; to: string } {
  return { from: toLocalIso(from), to: toLocalIso(to) };
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Con el constructor por partes, no sumando milisegundos: un día con cambio de horario no mide 24 h.
function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
