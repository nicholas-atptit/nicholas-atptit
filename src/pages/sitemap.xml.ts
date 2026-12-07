import type { APIRoute } from 'astro';
import { locales, pageUrl, type Locale } from '../lib/locale';
import { publicRoutes } from '../lib/routes';
export const GET: APIRoute = ({ site }) => {
  const address = (locale: Locale, path: string) => new URL(pageUrl(locale, path), site).href;
  const entries = publicRoutes.flatMap((path) => {
    const alternates = [...locales, 'x-default'].map((locale) =>
      `<xhtml:link rel="alternate" hreflang="${locale}" href="${address(locale === 'vi' ? 'vi' : 'en', path)}"/>`).join('');
    return locales.map((locale) => `<url><loc>${address(locale, path)}</loc>${alternates}</url>`);
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries.join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
