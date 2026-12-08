import { describe, expect, it } from 'vitest';
import { STR } from '../src/scripts/play/strings.js';

/** Las dos versiones de la interfaz de los juegos tienen que tener las mismas claves y tipos. */
const shape = (o: unknown): unknown =>
  o && typeof o === 'object' && !Array.isArray(o)
    ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)]).sort())
    : Array.isArray(o)
      ? o.map(shape)
      : typeof o;

describe('textos de los juegos', () => {
  it('es y en tienen la misma forma', () => {
    expect(shape(STR.en)).toEqual(shape(STR.es));
  });
  it('las funciones de texto aceptan sus argumentos', () => {
    for (const s of [STR.es, STR.en]) {
      expect(s.learned(1, 3)).toMatch(/1/);
      expect(s.dailyStreak(2)).toMatch(/2/);
      expect(s.rSent('AWS', 3)).toMatch(/x3/);
      expect(s.rSent('AWS', 1)).not.toMatch(/x1/);
    }
  });
  it('en no tiene textos en español', () => {
    const flat = JSON.stringify(STR.en, (_, v) => (typeof v === 'function' ? (v.length === 2 && /join/.test(String(v)) ? v(['X'], 'Y') : v('X', 'Y', 'Z', 'W', 'V')) : v));
    expect(flat).not.toMatch(/[áéíóúñ¿¡]/);
  });
});
