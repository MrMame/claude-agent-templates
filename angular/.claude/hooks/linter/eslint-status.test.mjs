// ========================================================================================
//  Beschreibung:
//
//  - Tests für ./eslint-status.mjs mit temporären Projektordnern.
// ========================================================================================

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import {
  declaredMajor,
  eslintStatus,
  lintKind,
  majorOf,
} from "./eslint-status.mjs";

const dirs = [];
after(() =>
  dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })),
);

describe("lintKind", () => {
  for (const [file, kind] of [
    ["src/a.js", "js"],
    ["x.MJS", "js"],
    ["src/a.ts", "ts"],
    ["src/a.tsx", "ts"],
    ["README.md", undefined],
    [undefined, undefined],
  ]) {
    it(`classifies ${file} as ${kind}`, () =>
      assert.equal(lintKind(file), kind));
  }
});

describe("majorOf / declaredMajor", () => {
  it("reads the first number of a range", () => {
    assert.equal(majorOf("^10.17.0"), 10);
    assert.equal(majorOf(">=9 <11"), 9);
    assert.equal(majorOf(undefined), undefined);
  });

  it("prefers devDependencies", () => {
    assert.equal(declaredMajor({ devDependencies: { eslint: "~9.1.0" } }), 9);
    assert.equal(declaredMajor({ dependencies: { eslint: "10" } }), 10);
    assert.equal(declaredMajor({}), undefined);
  });
});

describe("eslintStatus", () => {
  it("is ok with matching version and config", () => {
    const dir = project({
      declared: "^10.0.0",
      installed: "10.17.0",
      config: true,
    });
    const status = eslintStatus(dir, "js");
    assert.equal(status.ok, true);
    assert.match(status.bin, /eslint\.js$/);
  });

  for (const [name, setup, kind, reason] of [
    ["nothing set up", {}, "js", "missing"],
    [
      "declared but not installed",
      { declared: "^10.0.0" },
      "js",
      "not-installed",
    ],
    [
      "major mismatch",
      { declared: "^9.0.0", installed: "10.1.0", config: true },
      "js",
      "version",
    ],
    [
      "missing config",
      { declared: "^10.0.0", installed: "10.1.0" },
      "js",
      "config",
    ],
    [
      "ts without plugin",
      { declared: "^10.0.0", installed: "10.1.0", config: true },
      "ts",
      "typescript",
    ],
  ]) {
    it(`reports ${reason}: ${name}`, () => {
      const status = eslintStatus(project(setup), kind);
      assert.equal(status.ok, false);
      assert.equal(status.reason, reason);
      assert.ok(status.hint);
    });
  }

  it("accepts ts when typescript-eslint is installed", () => {
    const dir = project({
      declared: "^10.0.0",
      installed: "10.1.0",
      config: true,
      ts: true,
    });
    assert.equal(eslintStatus(dir, "ts").ok, true);
  });
});

function project({ declared, installed, config, ts }) {
  const dir = mkdtempSync(join(tmpdir(), "lint-hook-"));
  dirs.push(dir);
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify(declared ? { devDependencies: { eslint: declared } } : {}),
  );
  if (installed) {
    mkdirSync(join(dir, "node_modules", "eslint"), { recursive: true });
    writeFileSync(
      join(dir, "node_modules", "eslint", "package.json"),
      JSON.stringify({ version: installed }),
    );
  }
  if (config)
    writeFileSync(join(dir, "eslint.config.mjs"), "export default [];");
  if (ts)
    mkdirSync(join(dir, "node_modules", "typescript-eslint"), {
      recursive: true,
    });
  return dir;
}
