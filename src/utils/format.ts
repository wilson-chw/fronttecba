/** Formatea una fecha ISO ("YYYY-MM-DD") a "DD/MM/YYYY". Devuelve "—" si no hay valor o es inválida. */
export function formatFecha(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "—";
  return `${d}/${m}/${y}`;
}
