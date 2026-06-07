import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import type { Env } from '../../config/env.validation';

@Injectable()
export class MockStore implements OnModuleInit {
  private readonly logger = new Logger(MockStore.name);
  private readonly store = new Map<string, Map<string, Record<string, unknown>>>();
  private readonly seedFrom: string;
  private readonly persist: boolean;
  private readonly latencyMs: number;

  constructor(private readonly config: ConfigService<Env, true>) {
    this.seedFrom = this.config.get('SEED_FROM', { infer: true });
    this.persist = this.config.get('MOCK_PERSIST', { infer: true });
    this.latencyMs = this.config.get('MOCK_LATENCY_MS', { infer: true });
  }

  onModuleInit(): void {
    this.loadAll();
  }

  private loadAll(): void {
    // Resolve relative to the repo root.
    // In dev (ts-node), __dirname is <repo-root>/apps/api/src/datasource/mock  (5 levels up)
    // In prod (dist), __dirname is <repo-root>/apps/api/dist/datasource/mock  (5 levels up)
    const repoRoot = path.resolve(__dirname, '..', '..', '..', '..', '..');
    const dir = path.isAbsolute(this.seedFrom)
      ? path.join(repoRoot, this.seedFrom)
      : path.resolve(repoRoot, this.seedFrom);

    if (!fs.existsSync(dir)) {
      this.logger.warn(`MockStore: seed directory not found at ${dir} — starting empty`);
      return;
    }

    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      const tableName = path.basename(file, '.json');
      const filePath = path.join(dir, file);
      try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const rows: Record<string, unknown>[] = JSON.parse(raw);
        const map = new Map<string, Record<string, unknown>>();
        if (Array.isArray(rows)) {
          for (const row of rows) {
            if (row['id']) {
              map.set(String(row['id']), row);
            }
          }
        }
        this.store.set(tableName, map);
        this.logger.log(`MockStore: loaded ${tableName} (${map.size} rows)`);
      } catch (err) {
        this.logger.error(`MockStore: failed to load ${file}: ${(err as Error).message}`);
      }
    }
  }

  /** Returns the in-memory map for a table, creating it if absent. */
  table(name: string): Map<string, Record<string, unknown>> {
    if (!this.store.has(name)) {
      this.store.set(name, new Map());
    }
    return this.store.get(name)!;
  }

  /** Flushes a table map back to the JSON file (only when MOCK_PERSIST=true). */
  flush(name: string): void {
    if (!this.persist) return;

    const repoRoot = path.resolve(__dirname, '..', '..', '..', '..', '..');
    const dir = path.isAbsolute(this.seedFrom)
      ? path.join(repoRoot, this.seedFrom)
      : path.resolve(repoRoot, this.seedFrom);

    const filePath = path.join(dir, `${name}.json`);
    const rows = Array.from(this.table(name).values());
    try {
      fs.writeFileSync(filePath, JSON.stringify(rows, null, 2), 'utf8');
    } catch (err) {
      this.logger.error(`MockStore: flush failed for ${name}: ${(err as Error).message}`);
    }
  }

  /** Simulated latency — awaited by every mock repo method. */
  async delay(): Promise<void> {
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
  }
}
