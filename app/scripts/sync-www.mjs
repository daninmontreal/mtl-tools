#!/usr/bin/env node
// Copy the whole mtl-tools site (repo root) into app/www for Capacitor.
// Included: root *.html / *.js / *.json, libs/, tennis-proto-assets/.
// Excluded: app/ itself, .github, sport-proxy/, game-signal/, tools/,
// study/ PDFs (fetched online via GitHub/proxy as on the website),
// and root screenshots/videos (*.png/*.jpg/*.mp4, not referenced by pages).
// pdf.js is vendored from app/vendor/ and study.html is rewritten to it.
// KaTeX (formulas) and three.js r128 (flight3d) stay on CDN for now.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(appDir, '..');
const www = join(appDir, 'www');

const ROOT_EXTS = new Set(['.html', '.js', '.json']);
const DIRS = ['libs', 'tennis-proto-assets'];

async function main() {
  await rm(www, { recursive: true, force: true });
  await mkdir(www, { recursive: true });
  let count = 0;
  for (const name of await readdir(repo)) {
    if (ROOT_EXTS.has(extname(name))) {
      await cp(join(repo, name), join(www, name));
      count++;
    }
  }
  for (const d of DIRS) {
    await cp(join(repo, d), join(www, d), { recursive: true });
    console.log('copied dir', d);
  }
  // Vendor pdf.js locally.
  await mkdir(join(www, 'libs'), { recursive: true });
  for (const f of ['pdf.min.js', 'pdf.worker.min.js']) {
    await cp(join(appDir, 'vendor', f), join(www, 'libs', f));
  }
  const studyPath = join(www, 'study.html');
  let study = await readFile(studyPath, 'utf8');
  study = study
    .split('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js').join('libs/pdf.min.js')
    .split('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js').join('libs/pdf.worker.min.js');
  await writeFile(studyPath, study);
  console.log(`www synced: ${count} root files + ${DIRS.join(', ')} + vendored pdf.js`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
