/** All dates are local calendar days as "YYYY-MM-DD". Arithmetic is done in UTC so DST never shifts a day. */

const pad = (n: number) => String(n).padStart(2, "0");

export function todayStr(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toUTC(d: string): number {
  const [y, m, day] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day);
}

function fromUTC(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(d: string, n: number): string {
  return fromUTC(toUTC(d) + n * 86_400_000);
}

/** b − a in whole days. */
export function diffDays(a: string, b: string): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000);
}

export function weekday(d: string): string {
  return new Date(toUTC(d)).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
}

export function prettyDate(d: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Date(toUTC(d)).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}
