// LOCAL DEMO STORE. Not AWS. Persists to a JSON file so data survives restarts.
import fs from 'node:fs';
import path from 'node:path';
import { TABLES } from './schema.js';
import { conflict } from '../utils/errors.js';

export class ConditionFailed extends Error {}

export class MemoryRepo {
  constructor(file = path.resolve('data/local-db.json')) {
    this.mode = 'local';
    this.file = file;
    this.db = Object.fromEntries(Object.keys(TABLES).map((t) => [t, {}]));
    if (file && fs.existsSync(file)) {
      try { Object.assign(this.db, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { /* start fresh */ }
    }
    this._timer = null;
  }
  _persist() {
    if (!this.file) return;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.db));
    }, 200);
  }
  async create(table, item) {
    if (this.db[table][item.id]) throw conflict('Record already exists');
    this.db[table][item.id] = structuredClone(item);
    this._persist();
    return item;
  }
  async get(table, id) {
    const r = this.db[table][id];
    return r ? structuredClone(r) : null;
  }
  // Conditional update: all `ifEquals` fields must match, otherwise ConditionFailed (mirrors DynamoDB ConditionExpression).
  async update(table, id, patch, { ifEquals = {} } = {}) {
    const cur = this.db[table][id];
    if (!cur) throw new ConditionFailed('missing');
    for (const [k, v] of Object.entries(ifEquals)) {
      if ((cur[k] ?? null) !== v) throw new ConditionFailed(k);
    }
    Object.assign(cur, structuredClone(patch));
    this._persist();
    return structuredClone(cur);
  }
  async delete(table, id) { delete this.db[table][id]; this._persist(); }
  async queryBy(table, field, value) {
    return Object.values(this.db[table]).filter((r) => r[field] === value)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).map((r) => structuredClone(r));
  }
  async scan(table) {
    return Object.values(this.db[table]).map((r) => structuredClone(r));
  }
  async reset() {
    for (const t of Object.keys(this.db)) this.db[t] = {};
    this._persist();
  }
}
