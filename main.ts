// main.ts — hands The Sunken Atlas in: copies game/ and screenshots/ to the
// output directory and writes dossier.json with the kit's vendored library,
// under the same caps the scorer applies. Node 22, standard library only.
//
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  node serve.ts   then open the printed address in a desktop browser.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's caps: only the text cap shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse anyway (over 4 screenshots, one
// over 256 KiB, over 993 entries in game/, over 48 MiB, a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

if (!existsSync(join(root, "game", "index.html"))) {
  console.error("game/index.html is missing beside main.ts");
  process.exit(1);
}
mkdirSync(out, { recursive: true });
cpSync(join(root, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(root, "screenshots"))) {
  cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, "dossier.json"), dossier);
  console.log("dossier.json written: " + dossier.length + " bytes");
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error("no dossier.json written: " + err.message);
  process.exitCode = 1;
}
