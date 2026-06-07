import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { AppError } from '../utils/errors';

/**
 * Reads locale JSON files from the repo-root /locales directory.
 * Uses the same root-resolution strategy as MockStore (4 dirs up from __dirname
 * in both ts-node and compiled dist contexts).
 * Results are cached in memory by "<locale>/<namespace>" key.
 */
@Injectable()
export class I18nService {
  private readonly cache = new Map<string, object>();

  async load(locale: string, namespace: string): Promise<object> {
    const cacheKey = `${locale}/${namespace}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Resolve repo root using the SAME strategy as MockStore (mock-store.ts:29).
    // __dirname = <repo-root>/apps/api/{src,dist}/shared-services → 4 up reaches
    // <repo-root>/apps; locales/ lives at repo root, so 4 up is correct here
    // (shared-services is one level shallower than datasource/mock which is 5 up).
    const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
    const filePath = path.join(repoRoot, 'locales', locale, `${namespace}.json`);

    if (!fs.existsSync(filePath)) {
      throw new AppError('NOT_FOUND', 404);
    }

    let parsed: object;
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      parsed = JSON.parse(raw) as object;
    } catch {
      throw new AppError('NOT_FOUND', 404);
    }

    this.cache.set(cacheKey, parsed);
    return parsed;
  }
}
