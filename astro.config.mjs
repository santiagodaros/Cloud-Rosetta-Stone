// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { BRAND } from './src/lib/brand.ts';

// El sitio vive en la raíz de su dominio (Vercel). La URL pública sale de BRAND.site; SITE_URL la pisa
// a mano y en Vercel se usa el dominio de producción también en los previews, para que canonical, OG y
// sitemap apunten siempre al sitio real (nunca a localhost ni a un preview).
// BASE_PATH solo hace falta si alguna vez se sirve bajo un subpath.
const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.SITE_URL ?? (vercelProd ? `https://${vercelProd}` : BRAND.site);
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  // Precarga la página al pasar el mouse (o tocar) un link: junto con las view transitions,
  // cambiar de sección se siente instantáneo.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Three.js (solo en /play) pesa ~700 KB minificado: es esperado, no un error de chunking.
  vite: { plugins: [tailwindcss()], build: { chunkSizeWarningLimit: 800 } },
});
