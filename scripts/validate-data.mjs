#!/usr/bin/env node
/**
 * Fails (exit 1) if any dataset file is malformed:
 *  - every data/ledger/*.json record must pass FigureSchema (label, source, quote/locator, dates, notes...)
 *  - calculated records with a computable formula must reference existing ids
 *  - snapshots must carry source, licence and snapshot_date
 * Runs on Node 24+ (TypeScript type stripping for the shared schema).
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateLedgerFiles, validateSnapshot } from '../src/lib/validate.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const ledgerDir = args[0] ? path.resolve(args[0]) : path.join(ROOT, 'data', 'ledger');

async function readJsonDir(dir) {
  let names = [];
  try { names = (await readdir(dir)).filter((n) => n.endsWith('.json')); } catch { return {}; }
  const out = {};
  for (const n of names) out[n] = JSON.parse(await readFile(path.join(dir, n), 'utf8'));
  return out;
}

const problems = [];
const ledgers = await readJsonDir(ledgerDir);
const { count, errors } = validateLedgerFiles(ledgers);
problems.push(...errors);
if (!args[0]) {
  const snaps = await readJsonDir(path.join(ROOT, 'data', 'snapshots'));
  for (const [name, json] of Object.entries(snaps)) problems.push(...validateSnapshot(name, json));
}
if (problems.length) {
  console.error(`Dataset validation FAILED (${problems.length} problem(s)):`);
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log(`Dataset OK: ${Object.keys(ledgers).length} ledger file(s), ${count} figure(s).`);
