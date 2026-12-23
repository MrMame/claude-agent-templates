// ========================================================================================
//  Beschreibung:
//
//  - Tests für das Setup-Modul ./setup.mjs (ESLint).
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

describe("30-eslint", () => {
  it("adds scripts and config, hints at missing installation; second run adds nothing", () => {
    const dir = tempProject({ "package.json": {} });
    const ctx = createContext({ projectDir: dir, moduleDir });
    run(ctx);
    assert.deepEqual(statuses(ctx.results), [
      "added",
      "added",
      "added",
      "ok",
      "ok",
      "hint",
    ]);
    assert.match(readProjectFile(dir, "eslint.config.mjs"), /func-style/);
    assert.match(ctx.results.at(-1).text, /npm install --save-dev eslint/);

    const again = createContext({ projectDir: dir, moduleDir });
    run(again);
    assert.equal(statuses(again.results).includes("added"), false);
  });

  it("keeps an existing config and hints at missing rules", () => {
    const dir = tempProject({
      "package.json": {},
      "eslint.config.js": "export default [];",
    });
    const ctx = createContext({ projectDir: dir, moduleDir });
    run(ctx);
    assert.equal(
      readProjectFile(dir, "eslint.config.js"),
      "export default [];",
    );
    assert.equal(
      ctx.results.filter((result) => /enthält .* nicht/.test(result.text))
        .length,
      2,
    );
  });

  it("reports a missing config only once in check mode", () => {
    const ctx = createContext({
      projectDir: tempProject({ "package.json": {} }),
      moduleDir,
      check: true,
    });
    run(ctx);
    assert.equal(
      ctx.results.filter((result) => /eslint\.config/.test(result.text)).length,
      1,
    );
  });
});
