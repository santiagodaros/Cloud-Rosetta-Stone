import { describe, expect, it } from 'vitest';
import { loadFigures } from '../src/lib/figures.ts';
import { site } from '../src/lib/site.ts';

describe('figuras', () => {
  const figures = loadFigures();
  it('cada figura apunta a un concepto o capability que existe', () => {
    const concepts = new Set(site.concepts.map((c) => c.id));
    const caps = new Set(site.capabilities.map((c) => c.id));
    expect(Object.keys(figures.concepts).filter((id) => !concepts.has(id))).toEqual([]);
    expect(Object.keys(figures.capabilities).filter((id) => !caps.has(id))).toEqual([]);
  });
  it('todos los conceptos tienen figura', () => {
    expect(site.concepts.filter((c) => !figures.concepts[c.id]).map((c) => c.id)).toEqual([]);
  });
});
