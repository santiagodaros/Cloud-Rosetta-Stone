import type { APIRoute } from 'astro';
import { BRAND } from '../lib/brand.ts';
import { href } from '../lib/paths.ts';

/**
 * robots.txt: todo rastreable y el sitemap de @astrojs/sitemap. Los widgets (/embed/) no se
 * bloquean acá a propósito: llevan noindex y el crawler tiene que poder leerlo; tampoco están
 * en el sitemap.
 */
export const GET: APIRoute = ({ site }) =>
  new Response(['User-agent: *', 'Allow: /', '', `Sitemap: ${new URL(href('sitemap-index.xml'), site ?? BRAND.site).href}`, ''].join('\n'), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
