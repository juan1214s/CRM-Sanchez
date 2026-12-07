import { ChangeDetectionStrategy, Component, input, OnDestroy, output, signal } from '@angular/core';
import { AppButton } from './button';

/**
 * Muestra un secreto que la API entrega una sola vez (una API key, el secreto de un webhook,
 * un enlace de invitación), con botón para copiarlo y otro para cerrarlo.
 *
 * El secreto vive solo en el signal del componente que lo recibió: no pasa por la URL ni por el
 * almacenamiento del navegador, y al cerrar el aviso o salir de la pantalla se pierde. Si se
 * pierde, la salida es generar otro (y revocar el anterior), nunca recuperarlo.
 */
@Component({
  selector: 'app-one-time-secret',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppButton],
  templateUrl: './one-time-secret.html',
})
export class OneTimeSecret implements OnDestroy {
  readonly title = input.required<string>();
  readonly value = input.required<string>();
  /** Qué hacer con el secreto y qué pasa si se pierde. */
  readonly hint = input<string>('Cópialo ahora: no se vuelve a mostrar.');
  readonly dismissed = output<void>();

  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.value());
      this.copied.set(true);
      this.copyFailed.set(false);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.copied.set(false), 2500);
    } catch {
      // Sin permiso de portapapeles (o sin HTTPS): queda seleccionar y copiar a mano.
      this.copyFailed.set(true);
    }
  }

  protected selectAll(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
