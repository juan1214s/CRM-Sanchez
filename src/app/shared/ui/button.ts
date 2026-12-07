import { computed, Directive, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'quiet';

const base =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors ' +
  'disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer no-underline';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-strong',
  secondary: 'border border-ink bg-surface text-ink hover:bg-sand',
  danger: 'border border-line-strong bg-surface text-danger hover:bg-danger-soft',
  quiet: 'border border-line-strong bg-surface text-ink hover:bg-sand',
};

/**
 * Botón pill del diseño. Es una directiva sobre el `<button>` o `<a>` nativo, no un componente
 * que los envuelve: así se conservan el foco, el teclado, `type="submit"` y `routerLink`
 * sin reimplementar nada.
 *
 * Uso: `<button appButton variant="danger" type="button">Revocar</button>`
 */
@Directive({
  selector: 'button[appButton], a[appButton]',
  host: { '[class]': 'classes()' },
})
export class AppButton {
  readonly variant = input<ButtonVariant>('primary');
  protected readonly classes = computed(() => `${base} ${variants[this.variant()]}`);
}
