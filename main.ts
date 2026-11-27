// Deal Beacon — the program that hands the site in (Node 22, standard
// library only). It runs with no network and no build step: it copies the
// static site (app/) and the screenshots (screenshots/) from beside this
// file into the output directory, then writes dossier.json there with the
// vendored make.fun library, so the scorer can check the entry byte for
// byte against what the library itself would write.
//
// The program is deliberately synchronous: every step is a plain blocking
// call, so the process only exits once the whole output is on disk.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const appDir = join(repoRoot, 'app');
const shotsDir = join(repoRoot, 'screenshots');

mkdirSync(outputDir, { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });

// The whole site, as plain files: the gate caps app/ at 993 entries and
// 16 MiB, and the whole output at 1,000 entries and 64 MiB, so a small
// static site fits with room to spare.
cpSync(appDir, join(outputDir, 'app'), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`wrote ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);

// A quick self-check on what was handed in: the site's file count and the
// screenshot count, so a broken copy shows up here instead of at the gate.
import { readdirSync, statSync } from 'node:fs';
const appEntries = readdirSync(appDir);
const shotEntries = existsSync(shotsDir) ? readdirSync(shotsDir).filter((f) => statSync(join(shotsDir, f)).isFile()) : [];
console.log(`app/: ${appEntries.length} entries; screenshots/: ${shotEntries.length} images`);
