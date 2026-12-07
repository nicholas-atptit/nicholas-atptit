export const locales = ['en', 'vi'] as const;
export type Locale = (typeof locales)[number];
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function pageLocale(pathname: string): Locale {
  const relative = pathname.slice(base.length);
  return relative === '/vi' || relative.startsWith('/vi/') ? 'vi' : 'en';
}

export function pagePath(pathname: string): string {
  const relative = pathname.slice(base.length).replace(/^\//, '');
  return relative.replace(/^vi(?:\/|$)/, '');
}

export function pageUrl(locale: Locale, path = ''): string {
  return `${base}/${locale === 'vi' ? 'vi/' : ''}${path.replace(/^\//, '')}`;
}

export const assetUrl = (path: string) => `${base}/${path.replace(/^\//, '')}`;

export function pdfUrl(locale: Locale, legacyPath: string): string {
  return assetUrl(locale === 'vi' ? legacyPath.replace(/\.pdf$/u, '-VI.pdf') : legacyPath);
}

export function svgUrl(locale: Locale, path: string): string {
  return assetUrl(locale === 'vi' ? path.replace(/\.svg$/u, '-vi.svg') : path);
}

export function displayNumber(locale: Locale, value: number, fractionDigits?: number): string {
  if (fractionDigits === undefined) return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}
