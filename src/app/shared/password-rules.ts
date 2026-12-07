import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/**
 * Reglas de contraseña. Son las mismas que aplica la API (User.EnsureValidPassword): aquí solo
 * sirven para avisar antes de enviar; la API vuelve a validar.
 *
 * Se pide largo y nada más (12 a 128 caracteres), como recomienda NIST SP 800-63B: una frase
 * larga es más fuerte y más fácil de recordar que una clave corta con símbolos obligatorios.
 */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const passwordValidators: ValidatorFn[] = [
  Validators.required,
  Validators.minLength(PASSWORD_MIN_LENGTH),
  Validators.maxLength(PASSWORD_MAX_LENGTH),
];

/** Valida en el grupo que `field` y `confirmation` sean iguales. */
export function matchingPasswords(field: string, confirmation: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null =>
    group.get(field)?.value === group.get(confirmation)?.value ? null : { passwordMismatch: true };
}
