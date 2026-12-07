// main.ts — the entrypoint. One job: hand the game in.
// It copies game/ and screenshots/ from this repository into the output
// directory (/output, or $MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22 standard library only; no network, no installs.
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(import.meta.dirname);
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// Start from a clean output directory so a second run writes the same bytes.
// The grader forbids removing the output directory itself (EACCES -> exit 1),
// so clear only the entries inside it, never the directory. Copies from the
// read-only repo keep their read-only modes, so make each entry writable
// before removing it (a second run would otherwise fail with EACCES on them).
function removeEntry(p: string) {
  const st = lstatSync(p);
  if (st.isDirectory()) {
    chmodSync(p, 0o755);
    for (const e of readdirSync(p)) removeEntry(join(p, e));
    rmdirSync(p);
  } else {
    chmodSync(p, 0o644);
    rmSync(p, { force: true });
  }
}

mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  removeEntry(join(outDir, entry));
}

for (const name of ['game', 'screenshots']) {
  const src = join(repoRoot, name);
  if (!existsSync(src)) throw new Error(`main.ts: missing ${name}/ in ${repoRoot}`);
  cpSync(src, join(outDir, name), { recursive: true });
}

writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, dossierCaps));
// The grader reads /output as another user, so the dossier must be
// world-readable whatever the process umask is.
chmodSync(join(outDir, 'dossier.json'), 0o644);
