// main.ts — hands Emberfall Duel in: copies game/ and screenshots/ to
// the output directory and writes dossier.json with the kit's library.
//
// Grader environment notes (learned from a rejected submission):
// - The repo is mounted read-only and the working directory is /, so
//   every repo path is resolved from import.meta.url, never from cwd.
// - /output is an empty writable mount that cannot itself be removed
//   or chmodded, so only its *contents* are cleared, never the dir.
// - Copies must not inherit the repo's read-only modes (0444/0555):
//   files are written fresh and normalised to 0644, dirs to 0755.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

/** Make a tree removable even if a previous run left read-only modes. */
function makeWritable(path: string): void {
  let st;
  try {
    st = lstatSync(path);
  } catch {
    return;
  }
  try {
    chmodSync(path, st.isDirectory() ? 0o755 : 0o644);
  } catch {
    // Best effort: removal below reports any real failure.
  }
  if (st.isDirectory()) {
    for (const name of readdirSync(path)) makeWritable(join(path, name));
  }
}

/** Clear the output directory's contents, never the directory itself. */
function clearOutput(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    const entry = join(dir, name);
    makeWritable(entry);
    rmSync(entry, { recursive: true, force: true });
  }
}

/**
 * Copy a tree by writing every file fresh, so no read-only mode is
 * inherited from the source: directories end 0755, files end 0644.
 * Entries are visited in sorted order for identical runs.
 */
function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true, mode: 0o755 });
  chmodSync(dest, 0o755);
  for (const name of readdirSync(src).sort()) {
    const from = join(src, name);
    const to = join(dest, name);
    if (lstatSync(from).isDirectory()) {
      copyTree(from, to);
    } else {
      writeFileSync(to, readFileSync(from), { mode: 0o644 });
      chmodSync(to, 0o644);
    }
  }
}

/** Final pass: every output dir 0755, every output file 0644. */
function normaliseModes(dir: string): void {
  for (const name of readdirSync(dir)) {
    const entry = join(dir, name);
    if (lstatSync(entry).isDirectory()) {
      normaliseModes(entry);
      chmodSync(entry, 0o755);
    } else {
      chmodSync(entry, 0o644);
    }
  }
}

// Start from a clean output so two runs write identical bytes.
clearOutput(outDir);

for (const part of ['game', 'screenshots']) {
  copyTree(join(repoRoot, part), join(outDir, part));
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier, { mode: 0o644 });
chmodSync(dossierPath, 0o644);
normaliseModes(outDir);

console.log(`emberfall-duel: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
