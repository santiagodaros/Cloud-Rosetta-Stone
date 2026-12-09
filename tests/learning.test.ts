import { describe, expect, it } from 'vitest';
import { dailyReview, dayKey, isMastered, mastery, medal, needsReview, pickIndex, record, seeded, streak, weight, type LearnItem, type Mem } from '../src/lib/learning.ts';
import { nextRoute, routeProgress } from '../src/lib/route-client.ts';

const item = (key: string, p: LearnItem['p'], t = 'título', b = 'cuerpo'): LearnItem => ({ key, p, t, b });
const items = [item('a', 'aws'), item('b', 'aws'), item('c', 'azure'), item('d', 'gcp'), item('e', 'gcp')];

describe('memoria de aprendizaje', () => {
  it('record suma aciertos y errores sin mutar', () => {
    const m0: Mem = {};
    const m1 = record(m0, 'a', true, 10);
    const m2 = record(m1, 'a', false, 20);
    expect(m0).toEqual({});
    expect(m1.a).toEqual([1, 0, 10]);
    expect(m2.a).toEqual([1, 1, 20]);
    expect(isMastered(m1.a)).toBe(true);
    expect(needsReview(m2.a)).toBe(true);
  });

  it('weight prioriza lo fallado, después lo nuevo y casi nunca lo dominado', () => {
    const failed = weight(items[0], [0, 1, 0]);
    const fresh = weight(items[0], undefined);
    const known = weight(items[0], [3, 0, 0]);
    expect(failed).toBeGreaterThan(fresh);
    expect(fresh).toBeGreaterThan(known);
  });

  it('con nube de origen, baja las de tu nube y sube las que la comparan', () => {
    const own = weight(item('x', 'azure'), undefined, 'azure', ['Azure']);
    const other = weight(item('y', 'aws'), undefined, 'azure', ['Azure']);
    const compares = weight(item('z', 'aws', 'A diferencia de Azure, IAM…'), undefined, 'azure', ['Azure']);
    expect(own).toBeLessThan(other);
    expect(compares).toBeGreaterThan(other);
  });

  it('pickIndex respeta los pesos', () => {
    expect(pickIndex([0, 1, 0], () => 0.5)).toBe(1);
    expect(pickIndex([1, 1], () => 0.99)).toBe(1);
    expect(pickIndex([0, 0], () => 0.6)).toBe(1);
  });

  it('mastery y medal por nube', () => {
    const m: Mem = { a: [2, 0, 1], b: [0, 1, 1], d: [1, 0, 1] };
    const st = mastery(m, items, ['aws', 'azure', 'gcp']);
    expect(st.find((r) => r.p === 'aws')).toEqual({ p: 'aws', n: 2, mastered: 1, review: 1 });
    expect(medal(1, 2)).toBe('silver');
    expect(medal(4, 5)).toBe('gold');
    expect(medal(1, 4)).toBe('bronze');
    expect(medal(0, 4)).toBeNull();
    expect(medal(0, 0)).toBeNull();
  });
});

describe('repaso del día y racha', () => {
  it('streak cuenta días seguidos y tolera que hoy falte', () => {
    expect(streak(['2026-12-06', '2026-12-07', '2026-12-08'], '2026-12-08')).toBe(3);
    expect(streak(['2026-12-06', '2026-12-07'], '2026-12-08')).toBe(2);
    expect(streak(['2026-12-05'], '2026-12-08')).toBe(0);
    expect(streak(['2026-02-28', '2026-03-01'], '2026-03-01')).toBe(2);
  });

  it('dayKey usa la fecha local con ceros', () => {
    expect(dayKey(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
  });

  it('dailyReview es determinista y pone primero lo fallado', () => {
    const m: Mem = { c: [0, 2, 5], a: [3, 0, 1] };
    const r1 = dailyReview(items, m, '2026-12-08', 3).map((g) => g.key);
    const r2 = dailyReview(items, m, '2026-12-08', 3).map((g) => g.key);
    expect(r1).toEqual(r2);
    expect(r1[0]).toBe('c');
    expect(r1).not.toContain('a');
    expect(seeded('x')()).toBe(seeded('x')());
  });
});

describe('ruta multinube', () => {
  it('anota guías y arquitecturas sin duplicar', () => {
    let r = nextRoute({}, '/es/guide/azure/');
    r = nextRoute(r, '/es/patterns/async-worker/all/');
    r = nextRoute(r, '/es/patterns/async-worker/aws-vs-gcp/');
    expect(r).toEqual({ guide: 1, pats: ['async-worker'] });
    expect(nextRoute({}, '/es/guide/').guide).toBeUndefined();
  });

  it('calcula el avance acotado a cada meta', () => {
    const mem: Mem = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, [1, 0, 0]]));
    expect(routeProgress({ guide: 1, pats: ['a', 'b'] }, mem, { days: ['2026-12-08'] }, '2026-12-08')).toEqual([1, 2, 10, 1]);
    expect(routeProgress({}, {}, {}, '2026-12-08')).toEqual([0, 0, 0, 0]);
    // Elegir la nube de origen en el inicio completa el paso 1 aunque no se haya visitado la guía.
    expect(routeProgress({}, {}, {}, '2026-12-08', true)).toEqual([1, 0, 0, 0]);
  });
});
