import { validateServerEnv } from "./lib/server-env";

try {
  validateServerEnv();
  console.log("Server environment variables valid ✅");
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
#!/usr/bin/env node
// Usage: node scripts/compare-spec.mjs <wasm-spec.json> <ts-spec.json>
import { readFileSync } from 'node:fs';

// Names that are implementation details, not stable ABI
const IGNORE = (name) => name.startsWith('__') || name === '_constructor';

const stripDocs = (v) =>
  Array.isArray(v) ? v.map(stripDocs)
  : v && typeof v === 'object'
    ? Object.fromEntries(
        Object.keys(v).filter((k) => k !== 'doc').sort().map((k) => [k, stripDocs(v[k])]))
    : v;

/** Adapt here if your generators emit a different shape. */
function extract(entries) {
  const fns = [];
  const errors = [];
  for (const e of entries) {
    if (e.function_v0) {
      const f = stripDocs(e.function_v0);
      if (!IGNORE(f.name)) fns.push(f);
    } else if (e.error_enum_v0) {
      const en = stripDocs(e.error_enum_v0);
      en.cases = [...en.cases].sort((a, b) => a.value - b.value);
      errors.push(en);
    }
  }
  fns.sort((a, b) => a.name.localeCompare(b.name));
  errors.sort((a, b) => a.name.localeCompare(b.name));
  return { functions: fns, errors };
}

export function normalize(json) {
  return extract(Array.isArray(json) ? json : json.entries ?? []);
}

export function diff(a, b) {
  const problems = [];
  const names = (xs) => new Map(xs.map((x) => [x.name, JSON.stringify(x)]));
  for (const kind of ['functions', 'errors']) {
    const A = names(a[kind]);
    const B = names(b[kind]);
    for (const [n, v] of A) {
      if (!B.has(n)) problems.push(`${kind}: "${n}" only in WASM path`);
      else if (B.get(n) !== v) problems.push(`${kind}: "${n}" differs between paths`);
    }
    for (const n of B.keys()) if (!A.has(n)) problems.push(`${kind}: "${n}" only in TS fallback`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [wasmPath, tsPath] = process.argv.slice(2);
  const read = (p) => normalize(JSON.parse(readFileSync(p, 'utf8')));
  const wasm = read(wasmPath);
  const ts = read(tsPath);
  if (wasm.functions.length === 0) {
    console.error('WASM spec has no exported functions; refusing to pass on empty output');
    process.exit(2);
  }
  const problems = diff(wasm, ts);
  if (problems.length) {
    console.error('Spec generators disagree:\n' + problems.map((p) => ' - ' + p).join('\n'));
    process.exit(1);
  }
  console.log(`OK: ${wasm.functions.length} functions, ${wasm.errors.length} error enums match`);
}
