/**
 * Identidad del proyecto en un solo lugar: nombre, slogan, URL pública, repo y autoría.
 * Si cambia el dominio (p. ej. al renombrar el proyecto de Vercel a `nube-a-nube`), se cambia
 * `site` acá y nada más: astro.config, canonical, sitemap, robots, OG, feeds, llms.txt y el
 * dataset lo leen de este archivo. El MCP (paquete aparte) tiene su copia en mcp/src/data.ts.
 */
export const BRAND = {
  name: 'Nube a Nube',
  /** Slogan corto; va después del nombre: "Nube a Nube — la letra chica del multicloud". */
  slogan: { es: 'la letra chica del multicloud', en: 'the fine print of multicloud' },
  // El repo conserva su nombre original; si se renombra, cambiar acá (GitHub redirige los links viejos).
  repo: 'https://github.com/santiagodaros/Cloud-Rosetta-Stone',
  // URL pública del sitio (Vercel, en la raíz del dominio), sin barra final.
  site: 'https://cloud-rosetta-stone.vercel.app',
  author: {
    name: 'Santiago Da Ros',
    portfolio: 'https://portfolio-santiagodaros.vercel.app',
    // A completar con el perfil público (https://www.linkedin.com/in/…). Vacío = el link no se muestra.
    linkedin: '',
  },
} as const;
