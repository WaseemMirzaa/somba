// nanoid v3 (CJS-compatible; v4+ is ESM-only)
import { nanoid } from 'nanoid';

/**
 * Generates a prefixed ID string: `<prefix>_<nanoid(21)>`
 * e.g. newId('usr') → 'usr_V1StGXR8_Z5jdHi6B-myT'
 */
export function newId(prefix: string): string {
  return `${prefix}_${nanoid(21)}`;
}
