import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
export const ROOT = path.resolve(__dirname, '../..');
export function readJsonDir(rel: string): Record<string, unknown> {
  const dir = path.join(ROOT, rel);
  const out: Record<string, unknown> = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) out[f] = JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
  return out;
}
export const readJson = (rel: string) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
