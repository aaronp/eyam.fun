import { Kind, type TSchema } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';

/**
 * Pure: a copy of `value` with every schema `default` filled in, all the way down:
 * through objects, arrays, records and unions (a union takes the first variant that the
 * defaulted value then satisfies). TypeBox's own Value.Default stops at records and unions.
 * Values that do not fit the schema are returned as they are, for validation to report.
 */
export function withDefaults(schema: TSchema, value: unknown): unknown {
  const s = schema as TSchema & Record<string, unknown>;
  const v = value === undefined && 'default' in s ? structuredClone(s.default) : value;
  if (v === undefined || v === null) return v;

  switch (s[Kind]) {
    case 'Object': {
      if (typeof v !== 'object' || Array.isArray(v)) return v;
      const props = (s.properties ?? {}) as Record<string, TSchema>;
      const out: Record<string, unknown> = { ...(v as Record<string, unknown>) };
      for (const [key, sub] of Object.entries(props)) {
        const next = withDefaults(sub, out[key]);
        if (next !== undefined) out[key] = next;
      }
      return out;
    }
    case 'Record': {
      if (typeof v !== 'object' || Array.isArray(v)) return v;
      const pattern = (s.patternProperties ?? {}) as Record<string, TSchema>;
      const sub = Object.values(pattern)[0];
      if (!sub) throw new Error('bug: record schema without a value schema');
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, withDefaults(sub, x)]));
    }
    case 'Array': {
      if (!Array.isArray(v)) return v;
      return v.map((x) => withDefaults(s.items as TSchema, x));
    }
    case 'Union': {
      for (const variant of s.anyOf as TSchema[]) {
        const candidate = withDefaults(variant, v);
        if (Value.Check(variant, candidate)) return candidate;
      }
      return v;
    }
    default:
      return v;
  }
}
