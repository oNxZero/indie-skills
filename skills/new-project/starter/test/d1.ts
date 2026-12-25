// D1 on node:sqlite, built from the real migrations: no server, about a second for the whole suite.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function d1() {
  const db = new DatabaseSync(':memory:'), dir = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'));
  const make = (sql: string, args: any[] = []): any => {
    const all = () => db.prepare(sql).all(...args);
    return {
      bind: (...a: any[]) => make(sql, a),
      first: async () => all()[0] ?? null,
      all: async () => ({ results: all() }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
      now: () => db.prepare(sql).run(...args),
    };
  };
  return {
    raw: db,
    prepare: (sql: string) => make(sql),
    batch: async (list: any[]) => { db.exec('BEGIN'); try { const r = list.map((s) => s.now()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
}
