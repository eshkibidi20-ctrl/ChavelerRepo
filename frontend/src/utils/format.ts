/** Returns YYYY-MM-DD in the user's local timezone offset by `offsetDays`. */
export function getLocalIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Returns YYYY-MM in the user's local timezone. */
export function getLocalYearMonth(): string {
  return getLocalIsoDate(0).slice(0, 7);
}

/** Safely formats a CSV cell per RFC 4180 (escapes quotes and neutralizes formula prefixes). */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
