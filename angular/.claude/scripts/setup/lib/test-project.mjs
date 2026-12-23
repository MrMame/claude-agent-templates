// ========================================================================================
//  Beschreibung:
//
//  - Testhilfe: legt temporäre Projektordner mit vorgegebenen Dateien an und räumt sie nach
//  den Tests wieder ab. Genutzt von den *.test.mjs-Dateien des Setups.
// ========================================================================================

import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

const created = [];
after(() =>
  created.forEach((dir) => rmSync(dir, { recursive: true, force: true })),
);

// files: { 'pfad/datei': 'inhalt' }; Objekte werden als JSON geschrieben.
export function tempProject(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "claude-setup-"));
  created.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    const file = join(dir, ...relPath.split("/"));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(
      file,
      typeof content === "string" ? content : JSON.stringify(content, null, 2),
    );
  }
  return dir;
}

export function readProjectFile(dir, relPath) {
  return readFileSync(join(dir, ...relPath.split("/")), "utf8");
}

export function statuses(results) {
  return results.map((result) => result.status);
}
