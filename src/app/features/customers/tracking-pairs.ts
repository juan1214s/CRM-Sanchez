import { FormArray, FormControl, FormGroup, NonNullableFormBuilder, Validators } from '@angular/forms';
import { CUSTOMER_LIMITS } from '../../core/api/customer-types';

export type TrackingPairForm = FormGroup<{ key: FormControl<string>; value: FormControl<string> }>;

/** Un par clave-valor de tracking con los límites de la API. */
export function trackingPair(fb: NonNullableFormBuilder, key = '', value = ''): TrackingPairForm {
  return fb.group({
    key: [key, [Validators.maxLength(CUSTOMER_LIMITS.trackingKey)]],
    value: [value, [Validators.maxLength(CUSTOMER_LIMITS.trackingValue)]],
  });
}

/**
 * Convierte los pares del formulario en el objeto que espera la API. Los pares vacíos se
 * ignoran (son filas que la persona agregó y no llenó).
 */
export function toTracking(pairs: FormArray<TrackingPairForm>): Record<string, string> {
  const tracking: Record<string, string> = {};
  for (const { key, value } of pairs.getRawValue()) {
    if (key.trim() || value.trim()) tracking[key.trim()] = value.trim();
  }
  return tracking;
}

/**
 * Valida el conjunto: cada par con clave y valor, sin claves repetidas y como máximo 20,
 * igual que la API. Devuelve un mensaje para mostrar o null.
 */
export function trackingProblem(pairs: FormArray<TrackingPairForm>): string | null {
  const filled = pairs.getRawValue().filter(({ key, value }) => key.trim() || value.trim());
  if (filled.some(({ key, value }) => !key.trim() || !value.trim())) return 'Cada par de tracking necesita clave y valor.';
  const keys = filled.map(({ key }) => key.trim());
  if (new Set(keys).size !== keys.length) return 'Hay claves de tracking repetidas.';
  if (filled.length > CUSTOMER_LIMITS.trackingKeys) return `El tracking admite como máximo ${CUSTOMER_LIMITS.trackingKeys} pares.`;
  if (pairs.invalid) {
    return `Las claves admiten hasta ${CUSTOMER_LIMITS.trackingKey} caracteres y los valores hasta ${CUSTOMER_LIMITS.trackingValue}.`;
  }
  return null;
}
