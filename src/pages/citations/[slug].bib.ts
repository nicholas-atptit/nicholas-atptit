import type { APIRoute } from 'astro';
import { bibtex, publicPapers } from '../../lib/library';

export function getStaticPaths() {
  return publicPapers.map((paper) => ({ params: { slug: paper.slug }, props: { id: paper.id } }));
}
export const GET: APIRoute = ({ props }) =>
  new Response(bibtex(publicPapers.find((paper) => paper.id === props.id)!), {
    headers: { 'Content-Type': 'application/x-bibtex; charset=utf-8' },
  });
