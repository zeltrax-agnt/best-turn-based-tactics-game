// SLUICEBOUND hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json with the kit's vendored buildDossier library,
// byte for byte as the gate rebuilds it.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const from = join(repoDir, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
// Fail loudly here, not in the grader, if the cover shot went missing:
// the judge sees screenshots first, so 3-4 of them must hand in.
import { readdirSync } from 'node:fs';
const shots = readdirSync(join(repoDir, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n));
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`screenshots/ must hold 3-4 images, found ${shots.length}: ${shots.join(', ')}`);
}
console.log(`sluicebound: ${shots.length} screenshots (${shots.sort().join(', ')})`);

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`sluicebound: handed in game/ + screenshots/, dossier ${dossier.length} bytes`);
