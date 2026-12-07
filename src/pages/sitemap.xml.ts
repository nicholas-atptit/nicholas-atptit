import type { APIRoute } from 'astro';
import { projects, url } from '../lib/content';
export const GET: APIRoute = () => {
  const routes = [
    '',
    'about/',
    'experience/',
    'contact/',
    'cv/',
    'research/',
    'research/pillars/',
    'research/tracks/',
    'research/agenda/',
    'research/statement/',
    'publications/',
    'projects/',
    'engineering/',
    'engineering/lineage/',
    'engineering/cv/',
    ...projects.filter((p) => p.publicVisibility).map((p) => `projects/${p.slug}/`),
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((p) => `<url><loc>https://nicholas-atptit.github.io${url(p)}</loc></url>`).join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
