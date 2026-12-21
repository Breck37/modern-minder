#!/usr/bin/env node
// Lockfile integrity guard, run in CI (see .github/workflows/ci.yml).
//
// Fails when pnpm-lock.yaml:
//   - resolves a package from anywhere but the npm registry (a tarball URL,
//     a git repository or a local directory), which is how a hijacked
//     dependency usually sneaks in;
//   - has a package without an sha512 integrity hash;
//   - has the same key twice in a section, the corruption that concurrent
//     squash-merges left behind in November 2026.
//
// No dependencies on purpose: this script must not itself be a supply-chain risk.
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'pnpm-lock.yaml';
const lines = readFileSync(file, 'utf8').split('\n');
const errors = [];

let section = null;
let seen = new Set();
let packageCount = 0;
let resolutionCount = 0;

lines.forEach((line, i) => {
  const where = `${file}:${i + 1}`;

  const top = line.match(/^([a-zA-Z]+):/);
  if (top) {
    section = top[1];
    seen = new Set();
    return;
  }

  // Keys of `packages:` and `snapshots:` are indented by exactly two spaces.
  if (section === 'packages' || section === 'snapshots') {
    const key = line.match(/^ {2}(\S.*):$/);
    if (key) {
      if (seen.has(key[1])) errors.push(`${where} duplicate key ${key[1]}`);
      seen.add(key[1]);
      if (section === 'packages') packageCount++;
    }
  }

  const res = line.match(/^\s+resolution: (.*)$/);
  if (res) resolutionCount++;
  if (res && !/^\{integrity: sha512-[A-Za-z0-9+/=]+\}$/.test(res[1])) {
    errors.push(`${where} non-registry or unverified resolution: ${res[1]}`);
  }
});

if (packageCount !== resolutionCount) {
  errors.push(
    `${file}: ${packageCount} packages but ${resolutionCount} resolutions; every package needs an integrity hash`,
  );
}

if (errors.length) {
  console.error(`Lockfile check failed (${errors.length}):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`Lockfile check passed: ${file}`);
