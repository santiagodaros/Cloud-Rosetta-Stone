/**
 * Guía "Vengo de…" (F4-24): equivalencias, conceptos de base y las trampas que más duelen
 * para quien ya domina una nube y empieza en otra. Funciones puras sobre el contenido publicado.
 */
import { PROVIDER_META, t, type Locale } from './i18n.ts';
import type { Capability, Concept, Gotcha, Pattern, Provider, Severity } from './schema.ts';
import { PROVIDERS } from './schema.ts';

/** Los servicios que un ingeniero toca a diario, en el orden en que aparecen en la guía. */
export const GUIDE_CAPABILITIES = [
  'virtual-network',
  'network-filtering',
  'private-service-access',
  'private-dns',
  'workload-identity',
  'access-control',
  'secrets-store',
  'key-management',
  'object-storage',
  'managed-postgres',
  'message-queue',
  'event-driven-compute',
  'container-platform',
  'managed-kubernetes',
  'centralized-logging',
] as const;

/** Peso de cada severidad en el ranking de trampas: primero lo que te expone o te bloquea. */
export const SEVERITY_WEIGHT: Record<Severity, number> = { security: 5, iam: 4, networking: 3, cost: 3, reliability: 2, operations: 1 };

/** Bonus si la advertencia nombra la nube de origen: es una comparación explícita con lo que ya sabés. */
const MENTIONS_ORIGIN = 3;
/** Bonus si la advertencia es de un servicio del mapa de la guía. */
const IN_MAP = 1;

export type GuideGotcha = { pattern: Pattern; provider: Provider; gotcha: Gotcha; anchor: string };
export type Trap = GuideGotcha & { capability?: string; score: number };

/** Otras nubes, o solo la elegida como destino. */
export const targetsFor = (from: Provider, to?: Provider): Provider[] => (to && to !== from ? [to] : PROVIDERS.filter((p) => p !== from));

/** La capability de la pieza que afecta la advertencia (por sus roles), si la tiene. */
export function gotchaCapability(pattern: Pattern, gotcha: Gotcha): string | undefined {
  for (const id of gotcha.roles) {
    const role = pattern.roles.find((r) => r.id === id);
    if (role && role.kind === 'capability') return role.capability;
  }
  return undefined;
}

/** Primer servicio de la capability en una nube, o undefined si ahí no tiene equivalente directo. */
export function primaryService(cap: Capability, provider: Provider, lang: Locale): string | undefined {
  const entry = cap.providers[provider];
  return 'services' in entry ? t(entry.services[0].service, lang) : undefined;
}

/** Advertencias de una capability en las nubes dadas. */
export const capabilityGotchas = (entries: GuideGotcha[], capId: string, providers: Provider[]) =>
  entries.filter((e) => providers.includes(e.provider) && gotchaCapability(e.pattern, e.gotcha) === capId);

/**
 * Las trampas que más duelen viniendo de `from`: advertencias de las nubes destino, ordenadas por
 * severidad, comparación explícita con la nube de origen y pertenencia al mapa. Con dos destinos se
 * alternan, para que ninguna nube se coma la lista.
 */
export function rankTraps(entries: GuideGotcha[], from: Provider, targets: Provider[], n = 10): Trap[] {
  const origin = new RegExp(`\\b(${[PROVIDER_META[from].short, PROVIDER_META[from].name].join('|')})\\b`, 'i');
  const scored: Trap[] = entries
    .filter((e) => targets.includes(e.provider))
    .map((e) => {
      const capability = gotchaCapability(e.pattern, e.gotcha);
      const text = `${t(e.gotcha.title, 'es')} ${t(e.gotcha.body, 'es')}`;
      const score =
        SEVERITY_WEIGHT[e.gotcha.severity] +
        (origin.test(text) ? MENTIONS_ORIGIN : 0) +
        (capability && (GUIDE_CAPABILITIES as readonly string[]).includes(capability) ? IN_MAP : 0);
      return { ...e, capability, score };
    })
    .sort((a, b) => b.score - a.score || a.anchor.localeCompare(b.anchor));
  if (targets.length === 1) return scored.slice(0, n);
  const queues = targets.map((p) => scored.filter((x) => x.provider === p));
  const out: Trap[] = [];
  for (let i = 0; out.length < n && queues.some((q) => q[i]); i++) for (const q of queues) if (q[i] && out.length < n) out.push(q[i]);
  return out;
}

export type GuideStrings = { title: string; map: string; base: string; traps: string; noEquivalent: string; source: string; footer: string };

/** La guía en Markdown, para pegar en un onboarding o en el wiki del equipo. */
export function guideMarkdown(
  opts: { from: Provider; targets: Provider[]; lang: Locale; capabilities: Capability[]; concepts: Concept[]; traps: Trap[] },
  s: GuideStrings,
): string {
  const { from, targets, lang } = opts;
  const name = (p: Provider) => PROVIDER_META[p].short;
  const svc = (c: Capability, p: Provider) => primaryService(c, p, lang) ?? s.noEquivalent;
  const lines = [`# ${s.title}`, '', `## ${s.map}`, '', `| ${[from, ...targets].map(name).join(' | ')} |`, `|${[from, ...targets].map(() => '---').join('|')}|`];
  for (const c of opts.capabilities) lines.push(`| ${[from, ...targets].map((p) => svc(c, p)).join(' | ')} |`);
  lines.push('', `## ${s.base}`, '');
  for (const c of opts.concepts) lines.push(`- **${t(c.name, lang)}:** ${[from, ...targets].map((p) => `${name(p)}: ${t(c.providers[p].explanation, lang)}`).join(' / ')}`);
  lines.push('', `## ${s.traps}`, '');
  opts.traps.forEach((x, i) => lines.push(`${i + 1}. **[${name(x.provider)}]** ${t(x.gotcha.title, lang)}. ${s.source}: ${x.gotcha.sources[0] ?? '—'}`));
  lines.push('', `_${s.footer}_`);
  return lines.join('\n');
}
