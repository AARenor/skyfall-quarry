// Hands Skyfall Quarry in. Mirrors game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (default
// /output) and writes dossier.json there with make.fun's own library, so the file is exactly what
// the scorer rebuilds from the handed-in files. Run it with `node main.ts`; no build, no install.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

/** The repository root: main.ts's own directory, where game/ and screenshots/ sit. */
const HERE = fileURLToPath(new URL('.', import.meta.url));
/** Where the hand-in goes: the kit's MAKEFUN_OUTPUT_DIR, or /output when it is unset. */
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
/**
 * The kit's caps, as the bounty's gate.json gives them. text_max_bytes is the only one that shapes
 * the dossier's bytes; the rest only refuse a game, screenshot or path that would not fit.
 */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Copies one sibling directory to the output. An earlier run's copy is removed first so a deleted
 * source file cannot linger in the hand-in and change the dossier.
 */
function mirror(name) {
  const from = join(HERE, name);
  if (!existsSync(from)) throw new Error(`${name}/ is missing beside main.ts`);
  const to = join(OUT, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(OUT, { recursive: true });
mirror('game');
mirror('screenshots');

let dossier;
try {
  // Built from the copied directory, never the source: the dossier describes what was handed in.
  dossier = buildDossier(OUT, CAPS);
} catch (error) {
  if (error instanceof DossierError) {
    const cap = error.limit === null ? '' : ` (${error.limit})`;
    throw new Error(`dossier refused${cap}: ${error.message}`);
  }
  throw error;
}

const written = join(OUT, 'dossier.json');
writeFileSync(written, dossier);
console.log(`handed in ${join(OUT, 'game')} and ${join(OUT, 'screenshots')}`);
console.log(`wrote ${written} (${dossier.length} bytes)`);
