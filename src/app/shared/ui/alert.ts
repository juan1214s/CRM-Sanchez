import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type AlertKind = 'error' | 'success' | 'warning';

const kinds: Record<AlertKind, string> = {
  error: 'bg-danger-soft text-[#7d2512]',
  success: 'bg-ok-soft text-ok',
  warning: 'bg-warn-soft text-warn',
};

/**
 * Mensaje de resultado de una acción. Un error se anuncia de inmediato a los lectores de
 * pantalla (`role="alert"`); un éxito o un aviso, cuando terminen de leer (`role="status"`).
 */
@Component({
  selector: 'app-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.role]': 'kind() === "error" ? "alert" : "status"',
    '[class]': 'classes()',
  },
  template: '<ng-content />',
})
export class AppAlert {
  readonly kind = input<AlertKind>('error');
  protected readonly classes = computed(() => `block rounded-xl px-3.5 py-3 text-sm ${kinds[this.kind()]}`);
}
