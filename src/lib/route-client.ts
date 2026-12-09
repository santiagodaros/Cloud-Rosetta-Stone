/**
 * "Tu ruta multinube" (F4-25): cuatro pasos que conectan Guía, Arquitecturas, Jugar y el repaso
 * diario. Solo localStorage, sin cuentas ni trackers.
 */
import { dayKey, isMastered, type Mem } from './learning.ts';

export const ROUTE_KEY = 'nube-a-nube:ruta';
export const MEM_KEY = 'nube-a-nube:mem';
export const DAILY_KEY = 'nube-a-nube:daily';

export type RouteState = { guide?: number; pats?: string[] };
export type Daily = { days?: string[] };
/** Meta de cada paso: guía visitada, arquitecturas recorridas, advertencias dominadas, repaso de hoy. */
export const ROUTE_GOALS = [1, 3, 10, 1] as const;

/** Avance de cada paso, acotado a su meta. Función pura para poder testearla. */
export function routeProgress(route: RouteState, mem: Mem, daily: Daily, today: string, hasOrigin = false): number[] {
  // Paso 1 "Elegí de qué nube venís": vale elegirla en el inicio o visitar su guía.
  const values = [route.guide || hasOrigin ? 1 : 0, (route.pats ?? []).length, Object.values(mem).filter((r) => isMastered(r)).length, (daily.days ?? []).includes(today) ? 1 : 0];
  return values.map((v, i) => Math.min(v, ROUTE_GOALS[i]));
}

/** Anota la visita: una guía por nube de origen o una arquitectura. */
export function nextRoute(route: RouteState, path: string): RouteState {
  const out: RouteState = { ...route, pats: [...(route.pats ?? [])] };
  if (/\/guide\/(aws|azure|gcp)\//.test(path)) out.guide = 1;
  const m = path.match(/\/patterns\/([^/]+)\//);
  if (m && !out.pats!.includes(m[1])) out.pats!.push(m[1]);
  return out;
}

const read = <T>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v == null ? d : (JSON.parse(v) as T);
  } catch {
    return d;
  }
};

export function trackRoute(path: string): void {
  try {
    localStorage.setItem(ROUTE_KEY, JSON.stringify(nextRoute(read<RouteState>(ROUTE_KEY, {}), path)));
  } catch {
    /* sin storage: la ruta no avanza, nada más */
  }
}

/** Pinta el avance en los pasos `[data-route-step]` de la portada. */
export function paintRoute(root: HTMLElement, done: string, pending: string): void {
  const p = routeProgress(
    read<RouteState>(ROUTE_KEY, {}),
    read<Mem>(MEM_KEY, {}),
    read<Daily>(DAILY_KEY, {}),
    dayKey(new Date()),
    !!document.documentElement.dataset.origin,
  );
  root.querySelectorAll<HTMLElement>('[data-route-step]').forEach((el) => {
    const i = Number(el.dataset.routeStep);
    const ok = p[i] >= ROUTE_GOALS[i];
    el.dataset.done = String(ok);
    el.style.setProperty('--p', `${Math.round((p[i] / ROUTE_GOALS[i]) * 100)}%`);
    const st = el.querySelector('[data-route-status]');
    if (st) st.textContent = ok ? done : ROUTE_GOALS[i] > 1 ? `${p[i]}/${ROUTE_GOALS[i]}` : pending;
  });
  const n = p.filter((v, i) => v >= ROUTE_GOALS[i]).length;
  const c = root.querySelector('[data-route-count]');
  if (c) c.textContent = `${n}/4`;
}
