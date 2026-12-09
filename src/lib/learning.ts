/**
 * Capa de aprendizaje de los juegos (F4-25): qué advertencias sabés, cuáles repasar, racha diaria
 * y medallas por nube. Funciones puras: el estado vive en localStorage del navegador y entra acá
 * como datos, así se puede testear sin DOM.
 */
import type { Provider } from './schema.ts';

/** Por advertencia: [aciertos, errores, último intento en ms]. */
export type MemEntry = [number, number, number];
export type Mem = Record<string, MemEntry>;
export type LearnItem = { key: string; p: Provider; t: string; b: string };

/** Anota un intento sin mutar la memoria anterior. */
export function record(mem: Mem, key: string, ok: boolean, now: number): Mem {
  const r: MemEntry = mem[key] ? [...mem[key]] : [0, 0, 0];
  r[ok ? 0 : 1]++;
  r[2] = now;
  return { ...mem, [key]: r };
}

/** Dominada: acertaste más veces de las que fallaste. Para repasar: fallaste al menos tantas como acertaste. */
export const isMastered = (r?: MemEntry) => !!r && r[0] > r[1];
export const needsReview = (r?: MemEntry) => !!r && r[1] >= r[0];

/**
 * Peso de una advertencia al elegir la próxima pregunta: primero las que fallaste, después las que
 * nunca viste, y casi nunca las que ya sabés. Con nube de origen, se priorizan las de las otras
 * nubes y, entre ellas, las que nombran tu nube (son comparaciones con lo que ya conocés).
 */
export function weight(item: LearnItem, r: MemEntry | undefined, origin?: Provider, originNames: string[] = []): number {
  let w = !r ? 3 : needsReview(r) ? 7 : 1 / (1 + r[0]);
  if (origin) {
    if (item.p === origin) w *= 0.4;
    else if (originNames.some((n) => new RegExp(`\\b${n}\\b`, 'i').test(`${item.t} ${item.b}`))) w *= 2;
  }
  return w;
}

/** Elige un índice al azar proporcional a los pesos. `rnd` devuelve [0, 1). */
export function pickIndex(weights: number[], rnd: () => number): number {
  const total = weights.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return Math.floor(rnd() * weights.length);
  let x = rnd() * total;
  for (let i = 0; i < weights.length; i++) {
    x -= weights[i];
    if (x < 0) return i;
  }
  return weights.length - 1;
}

export type Mastery = { p: Provider; n: number; mastered: number; review: number };

export function mastery(mem: Mem, items: LearnItem[], providers: readonly Provider[]): Mastery[] {
  return providers.map((p) => {
    const mine = items.filter((g) => g.p === p);
    return { p, n: mine.length, mastered: mine.filter((g) => isMastered(mem[g.key])).length, review: mine.filter((g) => needsReview(mem[g.key])).length };
  });
}

export type Medal = 'gold' | 'silver' | 'bronze' | null;
/** Medalla de una nube según la proporción de advertencias dominadas. */
export function medal(mastered: number, n: number): Medal {
  if (!n) return null;
  const r = mastered / n;
  return r >= 0.8 ? 'gold' : r >= 0.5 ? 'silver' : r >= 0.25 ? 'bronze' : null;
}

/** Fecha local en formato YYYY-MM-DD. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Días seguidos con repaso hecho, contando hasta hoy (o hasta ayer si hoy todavía no repasaste). */
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  const d = new Date(`${today}T12:00:00`);
  if (!set.has(today)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Generador determinista: el repaso del día es el mismo si recargás la página. */
export function seeded(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

/**
 * Repaso del día: hasta `n` advertencias. Primero las que fallaste (las más viejas primero),
 * después las que nunca viste, y si sobra lugar, las dominadas que hace más tiempo no ves.
 */
export function dailyReview(items: LearnItem[], mem: Mem, day: string, n = 5): LearnItem[] {
  const rnd = seeded(day);
  const shuffled = items.map((g) => ({ g, k: rnd() })).sort((a, b) => a.k - b.k).map((x) => x.g);
  const review = shuffled.filter((g) => needsReview(mem[g.key])).sort((a, b) => mem[a.key][2] - mem[b.key][2]);
  const unseen = shuffled.filter((g) => !mem[g.key]);
  const known = shuffled.filter((g) => isMastered(mem[g.key])).sort((a, b) => mem[a.key][2] - mem[b.key][2]);
  return [...review, ...unseen, ...known].slice(0, n);
}
