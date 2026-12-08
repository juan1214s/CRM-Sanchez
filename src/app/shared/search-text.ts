/** El mismo límite que la API (SearchText.ContainsMaxLength): un texto más largo responde 400. */
export const SEARCH_TEXT_MAX = 100;

/** Texto de un filtro sin espacios sobrantes y con el largo que acepta la API; vacío = sin filtro. */
export function cleanText(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, SEARCH_TEXT_MAX) : undefined;
}

/** Teléfono para filtrar: la API compara solo dígitos y rechaza un texto sin ninguno. */
export function cleanPhone(value: string | undefined): string | undefined {
  const phone = cleanText(value);
  return phone && /\d/.test(phone) ? phone : undefined;
}
