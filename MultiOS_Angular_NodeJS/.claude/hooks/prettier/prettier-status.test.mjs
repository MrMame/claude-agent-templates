// ========================================================================================
//  Beschreibung:
//
//  - Tests für ./prettier-status.mjs mit temporären Projektordnern.
// ========================================================================================

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { prettierStatus } from "./prettier-status.mjs";

const dirs = [];
after(() =>
  dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })),
);

describe("prettierStatus", () => {
  it("is ok with matching version and config", () => {
    const dir = project({
      declared: "^3.0.0",
      installed: "3.4.2",
      config: true,
    });
    const status = prettierStatus(dir);
    assert.equal(status.ok, true);
    assert.equal(
      status.bin,
      join(dir, "node_modules", "prettier", "bin", "prettier.cjs"),
    );
  });

  it('accepts a "prettier" key in package.json as config', () => {
    const dir = project({
      declared: "^3.0.0",
      installed: "3.4.2",
      packageKey: true,
    });
    assert.equal(prettierStatus(dir).ok, true);
  });

  it("reads the bin path from the installed package.json", () => {
    const dir = project({
      declared: "^3.0.0",
      installed: "3.4.2",
      config: true,
      bin: { prettier: "./cli.js" },
    });
    assert.equal(
      prettierStatus(dir).bin,
      join(dir, "node_modules", "prettier", "cli.js"),
    );
  });

  for (const [name, setup, reason] of [
    ["nothing set up", {}, "missing"],
    ["declared but not installed", { declared: "^3.0.0" }, "not-installed"],
    [
      "major mismatch",
      { declared: "^2.0.0", installed: "3.4.2", config: true },
      "version",
    ],
    ["missing config", { declared: "^3.0.0", installed: "3.4.2" }, "config"],
  ]) {
    it(`reports ${reason}: ${name}`, () => {
      const status = prettierStatus(project(setup));
      assert.equal(status.ok, false);
      assert.equal(status.reason, reason);
      assert.ok(status.hint);
    });
  }
});

function project({ declared, installed, config, packageKey, bin }) {
  const dir = mkdtempSync(join(tmpdir(), "prettier-hook-"));
  dirs.push(dir);
  const pkg = {
    ...(declared ? { devDependencies: { prettier: declared } } : {}),
    ...(packageKey ? { prettier: {} } : {}),
  };
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg));
  if (installed) {
    mkdirSync(join(dir, "node_modules", "prettier"), { recursive: true });
    writeFileSync(
      join(dir, "node_modules", "prettier", "package.json"),
      JSON.stringify({ version: installed, bin: bin ?? "./bin/prettier.cjs" }),
    );
  }
  if (config) writeFileSync(join(dir, ".prettierrc.json"), "{}");
  return dir;
}
