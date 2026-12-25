import type { Locale } from './i18n';

/** Waktu perangkat sekarang dalam format input datetime-local (YYYY-MM-DDTHH:mm). */
export function nowInputValue(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Tampilkan persis jam yang diisi, tanpa konversi zona waktu. */
export function formatCardTime(value: string, locale: Locale): string {
  const date = new Date(`${value}Z`);
  if (isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
