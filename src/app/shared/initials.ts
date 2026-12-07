/**
 * Dos iniciales para un avatar. Con nombre y apellido usa sus primeras letras; si solo hay un
 * email, toma la parte antes de la @ y la parte después del primer punto, guion o número
 * ("ana.restrepo@x.com" da "AR", "luis@x.com" da "LU").
 */
export function initialsOf(nameOrEmail: string, lastName?: string | null): string {
  if (lastName && nameOrEmail && !nameOrEmail.includes('@')) {
    return (first(nameOrEmail) + first(lastName)).toUpperCase();
  }
  const local = nameOrEmail.split('@')[0] ?? '';
  const parts = local.split(/[._\-+\d]+/).filter(Boolean);
  if (parts.length >= 2) return (first(parts[0]) + first(parts[1])).toUpperCase();
  return local.slice(0, 2).toUpperCase() || '?';
}

function first(text: string): string {
  return Array.from(text.trim())[0] ?? '';
}
