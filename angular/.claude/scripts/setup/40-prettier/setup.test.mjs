// ========================================================================================
//  Beschreibung:
//
//  - Tests für das Setup-Modul ./setup.mjs (Prettier).
// ========================================================================================

import assert from "node:assert/strict";
import { dirname } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createContext } from "../lib/context.mjs";
import {
  readProjectFile,
  statuses,
  tempProject,
} from "../lib/test-project.mjs";
import { run } from "./setup.mjs";

const moduleDir = dirname(fileURLToPath(import.meta.url));

describe("40-prettier", () => {
  it("adds scripts, config and ignore file, hints at missing installation; second run adds nothing", () => {
    const dir = tempProject({ "package.json": {} });
    const ctx = createContext({ projectDir: dir, moduleDir });
    run(ctx);
    assert.deepEqual(statuses(ctx.results), [
      "added",
      "added",
      "added",
      "added",
      "hint",
    ]);
    assert.deepEqual(JSON.parse(readProjectFile(dir, ".prettierrc.json")), {});
    assert.match(readProjectFile(dir, ".prettierignore"), /package-lock\.json/);
    assert.match(ctx.results.at(-1).text, /npm install --save-dev prettier/);

    const again = createContext({ projectDir: dir, moduleDir });
    run(again);
    assert.equal(statuses(again.results).includes("added"), false);
  });

  it("keeps an existing config", () => {
    const dir = tempProject({
      "package.json": {},
      ".prettierrc": "semi: false\n",
    });
    const ctx = createContext({ projectDir: dir, moduleDir });
    run(ctx);
    assert.equal(readProjectFile(dir, ".prettierrc"), "semi: false\n");
    assert.ok(
      ctx.results.some((result) => result.text === ".prettierrc vorhanden"),
    );
  });

  it("reports ok when prettier is installed and configured", () => {
    const dir = tempProject({
      "package.json": { devDependencies: { prettier: "^3.0.0" } },
      "node_modules/prettier/package.json": {
        version: "3.4.2",
        bin: "./bin/prettier.cjs",
      },
      ".prettierrc.json": "{}",
    });
    const ctx = createContext({ projectDir: dir, moduleDir });
    run(ctx);
    assert.equal(ctx.results.at(-1).status, "ok");
  });

  it("writes nothing in check mode", () => {
    const dir = tempProject({ "package.json": {} });
    const ctx = createContext({ projectDir: dir, moduleDir, check: true });
    run(ctx);
    assert.equal(
      statuses(ctx.results).filter((status) => status === "missing").length,
      4,
    );
    assert.equal(ctx.exists(".prettierrc.json"), false);
  });
});
