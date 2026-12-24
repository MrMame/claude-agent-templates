// ========================================================================================
//  Beschreibung:
//
//  - Tests für ./packages.mjs.
// ========================================================================================

import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { declaredMajor, majorOf, readJson } from "./packages.mjs";

const dirs = [];
after(() =>
  dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })),
);

describe("majorOf", () => {
  it("reads the first number of a range", () => {
    assert.equal(majorOf("^3.4.2"), 3);
    assert.equal(majorOf(">=9 <11"), 9);
    assert.equal(majorOf(undefined), undefined);
  });
});

describe("declaredMajor", () => {
  it("prefers devDependencies and uses the given package name", () => {
    const pkg = {
      devDependencies: { prettier: "^3.0.0" },
      dependencies: { prettier: "2" },
    };
    assert.equal(declaredMajor(pkg, "prettier"), 3);
    assert.equal(
      declaredMajor({ dependencies: { prettier: "2" } }, "prettier"),
      2,
    );
    assert.equal(declaredMajor(pkg, "eslint"), undefined);
  });
});

describe("readJson", () => {
  it("returns parsed JSON or undefined", () => {
    const dir = mkdtempSync(join(tmpdir(), "hook-lib-"));
    dirs.push(dir);
    writeFileSync(join(dir, "ok.json"), '{"a":1}');
    writeFileSync(join(dir, "bad.json"), "{");
    assert.deepEqual(readJson(join(dir, "ok.json")), { a: 1 });
    assert.equal(readJson(join(dir, "bad.json")), undefined);
    assert.equal(readJson(join(dir, "missing.json")), undefined);
  });
});
