import { Directive } from '@angular/core';

/**
 * Campo de texto del diseño, como directiva sobre el `<input>`, `<select>` o `<textarea>`
 * nativo: sigue funcionando con formularios reactivos, autocompletado del navegador y
 * gestores de contraseñas sin ningún adaptador.
 *
 * `aria-[invalid=true]` pinta el borde de error: el formulario marca el campo inválido para
 * los lectores de pantalla y el mismo atributo da el estilo.
 */
@Directive({
  selector: 'input[appField], select[appField], textarea[appField]',
  host: {
    class:
      'block w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-[15px] text-ink ' +
      'placeholder:text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:border-[1.5px]',
  },
})
export class AppField {}

/** Etiqueta de un campo: texto pequeño en negrita sobre el control. */
@Directive({
  selector: 'label[appLabel]',
  host: { class: 'flex flex-col gap-1.5 text-[13px] font-semibold text-ink' },
})
export class AppLabel {}
