// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { BRAND } from './src/lib/brand.ts';

// El sitio vive en la raíz de su dominio (Vercel). La URL pública sale de BRAND.site; SITE_URL la pisa
// a mano y en Vercel se usa el dominio de producción también en los previews, para que canonical, OG y
// sitemap apunten siempre al sitio real (nunca a localhost ni a un preview).
// BASE_PATH solo hace falta si alguna vez se sirve bajo un subpath.
const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.SITE_URL ?? (vercelProd ? `https://${vercelProd}` : BRAND.site);
const base = process.env.BASE_PATH ?? '/';

// Fuera del sitemap: widgets embebibles y páginas noindex (offline, búsqueda), y las vistas de
// comparación que no son canónicas. Cada par existe en los dos órdenes con el mismo contenido; el
// canónico es el orden alfabético (aws-vs-azure, aws-vs-gcp, azure-vs-gcp), y la raíz del patrón
// (que muestra la vista por defecto) también apunta ahí. Ver canonicalView en src/lib/site.ts.
/** @param {string} page */
const notIndexable = (page) => {
  const path = new URL(page).pathname.replace(base === '/' ? '' : base.replace(/\/$/, ''), '');
  if (path === '/' || /^\/(es|en)\/(embed|offline|search)\//.test(path)) return true;
  if (/^\/(es|en)\/patterns\/[^/]+\/$/.test(path)) return true;
  const pair = path.match(/^\/(?:es|en)\/patterns\/[^/]+\/([a-z]+)-vs-([a-z]+)\/$/);
  return Boolean(pair && pair[1] > pair[2]);
};

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  // Precarga la página al pasar el mouse (o tocar) un link: junto con las view transitions,
  // cambiar de sección se siente instantáneo.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Three.js (solo en /play) pesa ~700 KB minificado: es esperado, no un error de chunking.
  integrations: [
    sitemap({
      filter: (page) => !notIndexable(page),
      i18n: { defaultLocale: 'es', locales: { es: 'es-AR', en: 'en-US' } },
    }),
  ],
  vite: { plugins: [tailwindcss()], build: { chunkSizeWarningLimit: 800 } },
});
