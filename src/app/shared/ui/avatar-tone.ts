/** Tonos pastel de los avatares, del diseño aprobado. Todos dejan el texto oscuro legible (4.5:1). */
const TONES = ['bg-[#f6d9c4]', 'bg-[#d9e6d3]', 'bg-[#e4dcf2]', 'bg-[#f6e7b8]', 'bg-[#d6e4ee]', 'bg-[#f3d2cc]'];

/** El mismo cliente siempre tiene el mismo color, en el listado y en su ficha. */
export function avatarTone(id: number): string {
  return TONES[Math.abs(id) % TONES.length];
}
