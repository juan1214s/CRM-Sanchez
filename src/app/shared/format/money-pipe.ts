import { inject, Pipe, PipeTransform } from '@angular/core';
import { AuthSession } from '../../core/auth/auth-session';

/**
 * Formatea un monto en la moneda de la empresa de la sesión: `{{ 2480000 | money }}` da
 * "$ 2.480.000" para COP. Sin decimales cuando el monto es entero, como se leen en Colombia;
 * con dos cuando los tiene.
 *
 * `pure: false` porque depende de la sesión (la moneda), no solo del monto. El costo es bajo:
 * los formateadores se guardan por moneda.
 */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly session = inject(AuthSession);

  transform(amount: number | null | undefined, currency?: string): string {
    if (amount === null || amount === undefined) return '';
    return formatMoney(amount, currency ?? this.session.account()?.currency ?? 'COP');
  }
}

const formatters = new Map<string, Intl.NumberFormat>();

/** Igual que el pipe, para usar desde TypeScript. */
export function formatMoney(amount: number, currency: string): string {
  let formatter = formatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    formatters.set(currency, formatter);
  }
  // Intl separa "$" y el número con un espacio duro; se normaliza a un espacio común.
  return formatter.format(amount).replace(/\s/g, ' ');
}
