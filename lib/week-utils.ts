const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isoFromUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseIsoDateToUtc(input: string): Date | null {
  if (!ISO_DATE_PATTERN.test(input)) {
    return null;
  }

  const [yearRaw, monthRaw, dayRaw] = input.split("-");
  const year = Number.parseInt(yearRaw, 10);
  const month = Number.parseInt(monthRaw, 10);
  const day = Number.parseInt(dayRaw, 10);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  if (isoFromUtcDate(parsed) !== input) {
    return null;
  }

  return parsed;
}

export function normalizeWeekStartToSundayIso(input: string): string | null {
  const parsed = parseIsoDateToUtc(input);
  if (!parsed) {
    return null;
  }

  const normalized = new Date(parsed.getTime());
  normalized.setUTCDate(normalized.getUTCDate() - normalized.getUTCDay());
  return isoFromUtcDate(normalized);
}

export function isSundayIsoDate(input: string): boolean {
  const parsed = parseIsoDateToUtc(input);
  if (!parsed) {
    return false;
  }

  return parsed.getUTCDay() === 0;
}

export function getCurrentSundayIso(now = new Date()): string {
  const normalized = new Date(now.getTime());
  normalized.setHours(0, 0, 0, 0);
  normalized.setDate(normalized.getDate() - normalized.getDay());
  const year = normalized.getFullYear();
  const month = String(normalized.getMonth() + 1).padStart(2, "0");
  const day = String(normalized.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parsed = parseIsoDateToUtc(isoDate);
  if (!parsed) {
    throw new Error("Invalid ISO date");
  }

  const shifted = new Date(parsed.getTime());
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return isoFromUtcDate(shifted);
}
