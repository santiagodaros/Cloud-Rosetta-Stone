import { describe, expect, it } from 'vitest';
import { GUIDE_CAPABILITIES, SEVERITY_WEIGHT, capabilityGotchas, guideMarkdown, primaryService, rankTraps, targetsFor } from '../src/lib/guide.ts';
import { allGotchas, site } from '../src/lib/site.ts';

describe('guía "Vengo de…" (F4-24)', () => {
  it('todas las capabilities del mapa existen en el diccionario', () => {
    for (const id of GUIDE_CAPABILITIES) expect(site.capabilities.some((c) => c.id === id), id).toBe(true);
  });

  it('los destinos son las otras dos nubes, o solo la elegida', () => {
    expect(targetsFor('azure')).toEqual(['aws', 'gcp']);
    expect(targetsFor('azure', 'gcp')).toEqual(['gcp']);
    expect(targetsFor('aws', 'aws')).toEqual(['azure', 'gcp']);
  });

  it('las trampas son de las nubes destino, sin repetir, y alternan entre ellas', () => {
    const traps = rankTraps(allGotchas, 'azure', ['aws', 'gcp']);
    expect(traps).toHaveLength(10);
    expect(traps.every((x) => x.provider !== 'azure')).toBe(true);
    expect(new Set(traps.map((x) => x.anchor + x.pattern.id)).size).toBe(10);
    expect(traps.map((x) => x.provider).slice(0, 4)).toEqual(['aws', 'gcp', 'aws', 'gcp']);
  });

  it('con un solo destino, quedan ordenadas por puntaje de mayor a menor', () => {
    const traps = rankTraps(allGotchas, 'azure', ['aws']);
    expect(traps.every((x) => x.provider === 'aws')).toBe(true);
    for (let i = 1; i < traps.length; i++) expect(traps[i - 1].score).toBeGreaterThanOrEqual(traps[i].score);
    expect(traps[0].score).toBeGreaterThanOrEqual(SEVERITY_WEIGHT.security);
  });

  it('las advertencias por capability salen de los roles del patrón', () => {
    const n = capabilityGotchas(allGotchas, 'object-storage', ['aws', 'gcp']).length;
    expect(n).toBeGreaterThan(0);
  });

  it('el Markdown trae el mapa completo, las trampas numeradas y sus fuentes', () => {
    const caps = GUIDE_CAPABILITIES.map((id) => site.capabilities.find((c) => c.id === id)!);
    const traps = rankTraps(allGotchas, 'gcp', targetsFor('gcp'));
    const md = guideMarkdown(
      { from: 'gcp', targets: targetsFor('gcp'), lang: 'es', capabilities: caps, concepts: site.concepts, traps },
      { title: 'Vengo de GCP', map: 'Mapa', base: 'Base', traps: 'Trampas', noEquivalent: 'sin equivalente directo', source: 'Fuente', footer: 'pie' },
    );
    expect(md).toContain('| GCP | Azure | AWS |');
    expect(md.split('\n').filter((l) => /^\| /.test(l))).toHaveLength(caps.length + 1);
    expect(md).toContain(`| ${primaryService(caps[0], 'gcp', 'es')} |`);
    expect(md.match(/^\d+\. \*\*\[/gm)).toHaveLength(traps.length);
    expect(traps.every((x) => md.includes(x.gotcha.sources[0]))).toBe(true);
  });
});
