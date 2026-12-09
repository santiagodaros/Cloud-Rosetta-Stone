import type { APIRoute } from 'astro';
import { Resvg } from '@resvg/resvg-js';

/**
 * Íconos de la PWA (F4-19), derivados de public/favicon.svg. `maskable` deja el logo dentro de la
 * zona segura (80 % central) sobre fondo lleno, para que Android pueda recortarlo en círculo.
 */
const SIZES = { '192': { size: 192, maskable: false }, '512': { size: 512, maskable: false }, 'maskable-512': { size: 512, maskable: true } } as const;

export function getStaticPaths() {
  return Object.keys(SIZES).map((size) => ({ params: { size } }));
}

const defs =
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>';
const glyph =
  '<g fill="#fff" opacity=".55"><circle cx="8.6" cy="12.2" r="2.6"/><circle cx="11.6" cy="10.6" r="3.4"/><rect x="6" y="11.4" width="9.6" height="3.4" rx="1.7"/></g><g fill="#fff"><circle cx="16.4" cy="21" r="3.6"/><circle cx="20.6" cy="18.6" r="4.8"/><circle cx="25" cy="21.4" r="3.2"/><rect x="12.8" y="20" width="15.4" height="4.6" rx="2.3"/></g><path d="M15.6 8.4c3.6-.4 6.2 1.3 7.4 4.4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/><path d="M20.6 12.2l2.5.7.8-2.5" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';

export const GET: APIRoute = ({ params }) => {
  const { size, maskable } = SIZES[params.size as keyof typeof SIZES];
  const svg = maskable
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${defs}<rect width="32" height="32" fill="url(#g)"/><g transform="translate(4.8 4.8) scale(0.7)">${glyph}</g></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${defs}<rect width="32" height="32" rx="7" fill="url(#g)"/>${glyph}</svg>`;
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'content-type': 'image/png' } });
};
