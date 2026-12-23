// ========================================================================================
//  Beschreibung:
//
//  - Tests für das Setup-Modul ./setup.mjs (Claude-Grundausstattung).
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

describe("10-core", () => {
  it("adds gitignore lines and scripts, second run changes nothing", () => {
    const dir = tempProject({
      "package.json": {},
      "src/.gitkeep": "",
      "scripts/.gitkeep": "",
    });
    run(createContext({ projectDir: dir }));
    assert.match(
      readProjectFile(dir, ".gitignore"),
      /\.claude\/settings\.local\.json\n\.claude\/logs\//,
    );
    assert.ok(
      JSON.parse(readProjectFile(dir, "package.json")).scripts["setup:claude"],
    );

    const ctx = createContext({ projectDir: dir });
    run(ctx);
    assert.ok(statuses(ctx.results).every((status) => status === "ok"));
  });

  it("hints at ng permissions without angular.json and missing folders", () => {
    const dir = tempProject({
      "package.json": {},
      ".claude/settings.json": { permissions: { allow: ["Bash(ng *)"] } },
    });
    const ctx = createContext({ projectDir: dir, check: true });
    run(ctx);
    const hints = ctx.results
      .filter((result) => result.status === "hint")
      .map((result) => result.text);
    assert.equal(hints.length, 3);
    assert.match(hints.join("\n"), /angular\.json[\s\S]*src\/[\s\S]*scripts\//);
  });
});
