// Figuras didácticas del diccionario (content/figures.yaml): cajas anidadas y secuencias con flechas.
// Se dibujan en HTML para que el texto se lea también en el celular.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { Text } from './schema.ts';

export type FigNode = {
  label: z.infer<typeof Text>;
  note?: z.infer<typeof Text>;
  /** Texto de la flecha que llega a este nodo desde el anterior. */
  via?: z.infer<typeof Text>;
  /** Contenidos: se dibujan dentro de la caja. */
  items?: FigNode[];
};

const Node: z.ZodType<FigNode> = z.lazy(() =>
  z.strictObject({ label: Text, note: Text.optional(), via: Text.optional(), items: z.array(Node).optional() }),
);
const Clouds = z.strictObject({ azure: z.array(Node).min(1), aws: z.array(Node).min(1), gcp: z.array(Node).min(1) });
export const Figures = z.strictObject({ concepts: z.record(z.string(), Clouds), capabilities: z.record(z.string(), Clouds) });

export const loadFigures = (root = process.cwd()) => Figures.parse(parse(readFileSync(join(root, 'content/figures.yaml'), 'utf8')));
