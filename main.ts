// Lantern Ice hand-in program.
//
// Copies this repository's game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR when set, otherwise /output) and writes dossier.json
// there with the kit's buildDossier, under this competition's caps. The copy
// is sorted and content-only, so two runs write byte-identical output.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function copyTreeSorted(sourceDir: string, targetDir: string): number {
  let copied = 0;
  mkdirSync(targetDir, { recursive: true });
  const names = readdirSync(sourceDir).sort();
  for (const name of names) {
    const from = join(sourceDir, name);
    const to = join(targetDir, name);
    if (statSync(from).isDirectory()) {
      copied += copyTreeSorted(from, to);
    } else {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

function handIn(): void {
  for (const part of ['game', 'screenshots']) {
    const source = join(repoRoot, part);
    if (!existsSync(source)) throw new Error(`missing ${part}/ beside main.ts`);
    const target = join(outputDir, part);
    rmSync(target, { recursive: true, force: true });
    const files = copyTreeSorted(source, target);
    console.log(`copied ${part}/ (${files} files)`);
  }
  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`wrote dossier.json (${dossier.length} bytes) to ${outputDir}`);
}

handIn();
