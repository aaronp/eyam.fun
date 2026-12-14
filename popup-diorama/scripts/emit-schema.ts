// Writes the manifest's JSON Schema, so manifests written as JSON get autocomplete and
// checking in editors: put "$schema": "./node_modules/popup-diorama/dist/popup-book.schema.json" at the top.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Manifest } from '../src/schema.ts';

/** In the file people write, a field with a default may be left out: it is not "required". */
function relaxDefaults(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(relaxDefaults);
  if (node === null || typeof node !== 'object') return node;
  const obj = Object.fromEntries(Object.entries(node).map(([k, v]) => [k, relaxDefaults(v)])) as Record<string, unknown>;
  const props = obj.properties as Record<string, { default?: unknown }> | undefined;
  if (props && Array.isArray(obj.required)) {
    obj.required = (obj.required as string[]).filter((k) => !(props[k] && 'default' in props[k]!));
  }
  return obj;
}

mkdirSync('dist', { recursive: true });
const schema = relaxDefaults(JSON.parse(JSON.stringify(Manifest))) as Record<string, unknown>;
writeFileSync('dist/popup-book.schema.json', JSON.stringify({ $schema: 'http://json-schema.org/draft-07/schema#', title: 'Pop-up book manifest', ...schema }, null, 2) + '\n');
console.log('wrote dist/popup-book.schema.json');
