/**
 * Datos del sitio cargados una sola vez por build. Si el contenido es inválido,
 * el build falla: nunca se publica algo que no pasó `pnpm validate`.
 */
import { loadContentOrThrow } from './content.ts';
import type { Exam, Gotcha, Pattern, Provider } from './schema.ts';
import { PROVIDERS } from './schema.ts';

export const site = loadContentOrThrow();

export const publishedPatterns = site.patterns.filter((p) => p.pattern.status === 'published');

/** Patrones publicados donde una capability cumple un rol, con sus advertencias (las de seguridad e IAM primero). */
export function capabilityUsage(capability: string) {
  return publishedPatterns.flatMap(({ pattern, implementations }) => {
    const roles = new Set(pattern.roles.flatMap((r) => (r.kind === 'capability' && r.capability === capability ? [r.id] : [])));
    if (!roles.size) return [];
    const weight = (sev: string) => (sev === 'security' || sev === 'iam' ? 0 : 1);
    const traps = (['azure', 'aws', 'gcp'] as const)
      .flatMap((provider) => (implementations[provider]?.gotchas ?? []).filter((g) => g.roles.some((r) => roles.has(r))).map((gotcha) => ({ provider, gotcha })))
      .sort((a, b) => weight(a.gotcha.severity) - weight(b.gotcha.severity));
    return [{ pattern, traps }];
  });
}

/** Vistas de comparación: todos los pares ordenados + "all" (las tres nubes). */
export const VIEWS: { id: string; providers: Provider[] }[] = [
  ...PROVIDERS.flatMap((a) => PROVIDERS.filter((b) => b !== a).map((b) => ({ id: `${a}-vs-${b}`, providers: [a, b] }))),
  { id: 'all', providers: [...PROVIDERS] },
];
export const DEFAULT_VIEW = 'azure-vs-aws';
/**
 * Vista canónica: cada par existe en los dos órdenes con el mismo contenido (solo cambia qué
 * columna va primero), así que el canónico es el orden alfabético. "all" es canónica de sí misma.
 * El sitemap (astro.config.mjs) excluye las no canónicas con la misma regla.
 */
export const canonicalView = (viewId: string) => {
  const m = viewId.match(/^([a-z]+)-vs-([a-z]+)$/);
  return m && m[1] > m[2] ? `${m[2]}-vs-${m[1]}` : viewId;
};

/** Todos los gotchas publicados en una lista plana (exámenes, práctica, API). */
export type GotchaEntry = { pattern: Pattern; provider: Provider; gotcha: Gotcha; anchor: string };
export const allGotchas: GotchaEntry[] = publishedPatterns.flatMap(({ pattern, implementations }) =>
  PROVIDERS.flatMap((provider) =>
    (implementations[provider]?.gotchas ?? []).map((gotcha) => ({ pattern, provider, gotcha, anchor: `${provider}-${gotcha.id}` })),
  ),
);

export const examsByCode = new Map<string, Exam>(site.exams.map((e) => [e.code, e]));
export const gotchasForExam = (code: string) => allGotchas.filter((g) => g.gotcha.exams.includes(code));
