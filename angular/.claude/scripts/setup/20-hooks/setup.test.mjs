// ========================================================================================
//  Beschreibung:
//
//  - Tests für das Setup-Modul ./setup.mjs (Hooks).
// ========================================================================================

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createContext } from "../lib/context.mjs";
import {
  readProjectFile,
  statuses,
  tempProject,
} from "../lib/test-project.mjs";
import { run } from "./setup.mjs";

describe("20-hooks", () => {
  it("adds test:hooks and accepts the running Node version", () => {
    const dir = tempProject({ "package.json": {} });
    const ctx = createContext({ projectDir: dir });
    run(ctx);
    assert.deepEqual(statuses(ctx.results), ["added", "ok"]);
    assert.equal(
      JSON.parse(readProjectFile(dir, "package.json")).scripts["test:hooks"],
      "node --test .claude/hooks",
    );
  });
});
