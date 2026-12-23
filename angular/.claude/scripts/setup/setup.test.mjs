// ========================================================================================
//  Beschreibung:
//
//  - Tests für das Hauptskript ./setup.mjs mit einem eigenen Modulordner: Reihenfolge,
//  übersprungene Ordner, Fehler eines Moduls, --check, --list, --only, fehlende package.json.
// ========================================================================================

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findModules, main } from "./setup.mjs";
import { tempProject } from "./lib/test-project.mjs";

const MODULES = tempProject({
  "20-b/setup.mjs":
    "export const title = 'B'; export function run(ctx) { ctx.ensureScripts({ b: 'x' }); }",
  "10-a/setup.mjs": "export function run(ctx) { ctx.hint('a'); }",
  "30-bad/setup.mjs": "export function run() { throw new Error('kaputt'); }",
  "_aus/setup.mjs":
    "export function run() { throw new Error('darf nicht laufen'); }",
  "lib/setup.mjs":
    "export function run() { throw new Error('darf nicht laufen'); }",
  "ohne-setup/readme.txt": "",
});

describe("findModules", () => {
  it("sorts by folder name and skips lib, _-folders and folders without setup.mjs", () => {
    assert.deepEqual(findModules(MODULES), ["10-a", "20-b", "30-bad"]);
  });
});

describe("main", () => {
  it("runs all modules, continues after an error and returns 1", async () => {
    const { code, out } = await run([], tempProject({ "package.json": {} }));
    assert.equal(code, 1);
    assert.match(out, /── 10-a ──[\s\S]*── 20-b \(B\) ──[\s\S]*── 30-bad ──/);
    assert.match(out, /✖ Modul abgebrochen: kaputt/);
    assert.doesNotMatch(out, /darf nicht laufen/);
  });

  it("returns 1 in check mode when something is missing, 0 when complete", async () => {
    const project = tempProject({ "package.json": {} });
    assert.equal((await run(["--check", "--only", "20-b"], project)).code, 1);
    assert.equal((await run(["--only", "20-b"], project)).code, 0);
    assert.equal((await run(["--check", "--only", "20-b"], project)).code, 0);
  });

  it("lists modules without running them", async () => {
    const { code, out } = await run(["--list"], tempProject());
    assert.equal(code, 0);
    assert.equal(out, "10-a\n20-b\n30-bad");
  });

  it("stops without package.json and on unknown arguments", async () => {
    assert.equal((await run([], tempProject())).code, 1);
    assert.equal((await run(["--foo"], tempProject())).code, 2);
  });
});

async function run(argv, projectDir) {
  const lines = [];
  const code = await main(argv, {
    setupDir: MODULES,
    projectDir,
    log: (line) => lines.push(line),
  });
  return { code, out: lines.join("\n") };
}
