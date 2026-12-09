import { describe, expect, it } from 'vitest';
import { canonicalView, VIEWS } from '../src/lib/site.ts';

describe('vista canónica de las comparaciones', () => {
  it('cada par apunta a su orden alfabético y "all" a sí misma', () => {
    expect(canonicalView('azure-vs-aws')).toBe('aws-vs-azure');
    expect(canonicalView('gcp-vs-aws')).toBe('aws-vs-gcp');
    expect(canonicalView('gcp-vs-azure')).toBe('azure-vs-gcp');
    expect(canonicalView('aws-vs-azure')).toBe('aws-vs-azure');
    expect(canonicalView('all')).toBe('all');
  });

  it('las vistas canónicas son exactamente tres pares más "all"', () => {
    const canon = new Set(VIEWS.map((v) => canonicalView(v.id)));
    expect([...canon].sort()).toEqual(['all', 'aws-vs-azure', 'aws-vs-gcp', 'azure-vs-gcp']);
  });
});
