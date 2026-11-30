// Hand the entry in: copy the playable game/ and its screenshots/ into the output directory,
// then write dossier.json from what actually landed there, using the same buildDossier the
// make.fun scorer runs. MAKEFUN_OUTPUT_DIR picks the directory; it defaults to /output.
//
//   mkdir -p /tmp/mfout && MAKEFUN_OUTPUT_DIR=/tmp/mfout node main.ts
//
// Each copy starts clean, so a file removed from game/ never lingers in an older hand-in.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

/** The directory this script lives in: the repository root. */
const ROOT = dirname(fileURLToPath(import.meta.url));
/** Where the hand-in goes: the environment's choice, or /output. */
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

/** The bounty gate's caps, passed through exactly as the scorer passes them. */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

/** Copy one repository directory to the output, replacing any earlier copy of it. */
function copyDirectory(name: string): void {
  const from = join(ROOT, name);
  const to = join(OUT_DIR, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(OUT_DIR, { recursive: true });
copyDirectory('game');
copyDirectory('screenshots');

// Build from the output directory itself, so the dossier describes the bytes being handed in.
const dossier = buildDossier(OUT_DIR, CAPS);
writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);

console.log(`Handed in Skyfall Quarry to ${OUT_DIR}`);
console.log(`  game/        ${join(OUT_DIR, 'game')}`);
console.log(`  screenshots/ ${join(OUT_DIR, 'screenshots')}`);
console.log(`  dossier.json ${dossier.length} bytes`);
