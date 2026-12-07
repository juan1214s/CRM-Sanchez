import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Pantalla provisional para las secciones que llegan en las próximas partes (ver
 * docs/roadmap.md). Se reemplaza ruta por ruta; desaparece al terminar la parte 4.
 */
@Component({
  selector: 'app-coming-soon-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto flex max-w-3xl flex-col gap-2 px-5 py-10 sm:px-10">
      <h1 class="font-display text-[34px] font-semibold tracking-tight">{{ title() }}</h1>
      <p class="text-sm text-muted">Esta sección todavía está en construcción.</p>
    </section>
  `,
})
export class ComingSoonPage {
  /** Llega desde `data` de la ruta gracias a withComponentInputBinding. */
  readonly title = input('');
}
