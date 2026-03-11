const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Escapes a CSV cell value and neutralizes spreadsheet formula injection
 * (CWE-1236) by prefixing dangerous leading characters with a single quote.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = FORMULA_PREFIX_REGEX.test(raw) ? `'${raw}` : raw;
  const needsQuotes = /[",\r\n]/.test(safe) || safe !== raw;
  if (!needsQuotes) return safe;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

export function slugifyOrganizationName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return base || "organization";
}
