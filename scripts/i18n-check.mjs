#!/usr/bin/env node
/**
 * i18n-check.mjs
 *
 * Verifies FR/EN locale key parity and ErrorCode coverage in errors.json.
 * Exit 0 = all good. Exit 1 = mismatches found (prints details).
 *
 * Usage: node scripts/i18n-check.mjs
 * Prerequisite: npm run build --workspace packages/contracts (for dist/error-codes.js)
 */

import { readFileSync, readdirSync } from 'fs';
import { resolve, join, basename } from 'path';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(__dirname, '..');
const LOCALES_DIR = join(ROOT, 'locales');

// ── helpers ──────────────────────────────────────────────────────────────────

/**
 * Recursively flatten a nested object to dot-separated keys.
 * e.g. { AUTH: { INVALID_CREDENTIALS: "..." } } → { "AUTH.INVALID_CREDENTIALS": "..." }
 */
function flatten(obj, prefix = '') {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flatten(value, fullKey));
    } else {
      result[fullKey] = value;
    }
  }
  return result;
}

function readJson(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error(`[i18n-check] Failed to parse ${filePath}: ${err.message}`);
    process.exit(1);
  }
}

function getNamespaces(locale) {
  const dir = join(LOCALES_DIR, locale);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => basename(f, '.json'));
}

// ── 1. Parity check ──────────────────────────────────────────────────────────

let failures = 0;

const frNamespaces = new Set(getNamespaces('fr'));
const enNamespaces = new Set(getNamespaces('en'));

const onlyInFr = [...frNamespaces].filter((ns) => !enNamespaces.has(ns));
const onlyInEn = [...enNamespaces].filter((ns) => !frNamespaces.has(ns));

if (onlyInFr.length > 0) {
  console.error(`[i18n-check] Namespaces present in fr but missing in en: ${onlyInFr.join(', ')}`);
  failures++;
}
if (onlyInEn.length > 0) {
  console.error(`[i18n-check] Namespaces present in en but missing in fr: ${onlyInEn.join(', ')}`);
  failures++;
}

const sharedNamespaces = [...frNamespaces].filter((ns) => enNamespaces.has(ns));

for (const ns of sharedNamespaces) {
  const frPath = join(LOCALES_DIR, 'fr', `${ns}.json`);
  const enPath = join(LOCALES_DIR, 'en', `${ns}.json`);

  const frFlat = flatten(readJson(frPath));
  const enFlat = flatten(readJson(enPath));

  const frKeys = new Set(Object.keys(frFlat));
  const enKeys = new Set(Object.keys(enFlat));

  const missingInEn = [...frKeys].filter((k) => !enKeys.has(k));
  const missingInFr = [...enKeys].filter((k) => !frKeys.has(k));

  if (missingInEn.length > 0) {
    console.error(
      `[i18n-check] ${ns}: keys present in fr but missing in en:\n  ${missingInEn.join('\n  ')}`,
    );
    failures++;
  }
  if (missingInFr.length > 0) {
    console.error(
      `[i18n-check] ${ns}: keys present in en but missing in fr:\n  ${missingInFr.join('\n  ')}`,
    );
    failures++;
  }

  if (missingInEn.length === 0 && missingInFr.length === 0) {
    console.log(`[i18n-check] ${ns}: ✓ FR/EN parity OK (${frKeys.size} keys)`);
  }
}

// ── 2. ErrorCode coverage check ──────────────────────────────────────────────

const contractsDistPath = join(ROOT, 'packages', 'contracts', 'dist', 'error-codes.js');

let ERROR_CODE;
try {
  const mod = await import(contractsDistPath);
  ERROR_CODE = mod.ERROR_CODE;
} catch (err) {
  console.error(
    `[i18n-check] Cannot import ${contractsDistPath}: ${err.message}\n` +
      `  Run: npm run build --workspace packages/contracts`,
  );
  process.exit(1);
}

for (const locale of ['fr', 'en']) {
  const errorsPath = join(LOCALES_DIR, locale, 'errors.json');
  const errorsFlat = flatten(readJson(errorsPath));
  const errorsKeys = new Set(Object.keys(errorsFlat));

  const missing = ERROR_CODE.filter((code) => !errorsKeys.has(code));

  if (missing.length > 0) {
    console.error(
      `[i18n-check] errors.json (${locale}): missing ${missing.length} ErrorCode(s):\n  ${missing.join('\n  ')}`,
    );
    failures++;
  } else {
    console.log(
      `[i18n-check] errors.json (${locale}): ✓ all ${ERROR_CODE.length} ErrorCode(s) covered`,
    );
  }
}

// ── Result ────────────────────────────────────────────────────────────────────

if (failures > 0) {
  console.error(`\n[i18n-check] FAILED — ${failures} issue(s) found.`);
  process.exit(1);
} else {
  console.log('\n[i18n-check] PASSED — all locale keys match and ErrorCodes covered.');
  process.exit(0);
}
