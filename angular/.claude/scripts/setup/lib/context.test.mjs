// ========================================================================================
//  Beschreibung:
//
//  - Tests für ./context.mjs: jedes Werkzeug in einem temporären Projektordner.
// ========================================================================================

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createContext } from "./context.mjs";
import { readProjectFile, statuses, tempProject } from "./test-project.mjs";

describe("ensureScripts", () => {
  it("adds missing scripts and keeps order, indent and trailing newline", () => {
    const dir = tempProject({
      "package.json":
        '{\n    "name": "x",\n    "scripts": {\n        "a": "1"\n    }\n}\n',
    });
    const ctx = createContext({ projectDir: dir });
    ctx.ensureScripts({ a: "1", b: "2" });
    assert.deepEqual(statuses(ctx.results), ["ok", "added"]);
    assert.equal(
      readProjectFile(dir, "package.json"),
      '{\n    "name": "x",\n    "scripts": {\n        "a": "1",\n        "b": "2"\n    }\n}\n',
    );
  });

  it("never overwrites a different value", () => {
    const dir = tempProject({
      "package.json": { scripts: { lint: "tslint" } },
    });
    const ctx = createContext({ projectDir: dir });
    ctx.ensureScripts({ lint: "eslint ." });
    assert.deepEqual(statuses(ctx.results), ["hint"]);
    assert.equal(
      JSON.parse(readProjectFile(dir, "package.json")).scripts.lint,
      "tslint",
    );
  });

  it("creates the scripts block when missing", () => {
    const dir = tempProject({ "package.json": { name: "x" } });
    createContext({ projectDir: dir }).ensureScripts({ a: "1" });
    assert.deepEqual(JSON.parse(readProjectFile(dir, "package.json")).scripts, {
      a: "1",
    });
  });

  it("writes nothing in check mode", () => {
    const dir = tempProject({ "package.json": { name: "x" } });
    const ctx = createContext({ projectDir: dir, check: true });
    ctx.ensureScripts({ a: "1" });
    assert.deepEqual(statuses(ctx.results), ["missing"]);
    assert.equal(
      JSON.parse(readProjectFile(dir, "package.json")).scripts,
      undefined,
    );
  });
});

describe("ensureGitignore", () => {
  it("creates the file with header", () => {
    const dir = tempProject();
    createContext({ projectDir: dir }).ensureGitignore(["a/", "b"]);
    assert.equal(readProjectFile(dir, ".gitignore"), "# Claude Code\na/\nb\n");
  });

  it("appends only missing lines to an existing file without trailing newline", () => {
    const dir = tempProject({ ".gitignore": "node_modules/\na/" });
    const ctx = createContext({ projectDir: dir });
    ctx.ensureGitignore(["a/", "b"]);
    assert.deepEqual(statuses(ctx.results), ["ok", "added"]);
    assert.equal(
      readProjectFile(dir, ".gitignore"),
      "node_modules/\na/\n\n# Claude Code\nb\n",
    );
  });

  it("reports ok on second run", () => {
    const dir = tempProject();
    createContext({ projectDir: dir }).ensureGitignore(["a/"]);
    const ctx = createContext({ projectDir: dir });
    ctx.ensureGitignore(["a/"]);
    assert.deepEqual(statuses(ctx.results), ["ok"]);
  });
});

describe("ensureFile", () => {
  it("copies the template only when no alternative exists", () => {
    const template = join(
      tempProject({ "tpl.mjs": "export default [];" }),
      "tpl.mjs",
    );
    const dir = tempProject();
    createContext({ projectDir: dir }).ensureFile("c.mjs", template, {
      alternatives: ["c.js"],
    });
    assert.equal(readProjectFile(dir, "c.mjs"), "export default [];");

    const other = tempProject({ "c.js": "x" });
    const ctx = createContext({ projectDir: other });
    ctx.ensureFile("c.mjs", template, { alternatives: ["c.js"] });
    assert.deepEqual(statuses(ctx.results), ["ok"]);
    assert.equal(existsSync(join(other, "c.mjs")), false);
  });
});

describe("expectText", () => {
  it("finds a file by pattern and checks each word", () => {
    const dir = tempProject({
      "eslint.config.js": "rules: { 'func-style': 'error' }",
    });
    const ctx = createContext({ projectDir: dir });
    ctx.expectText("eslint.config.*", ["func-style", "no-inner-declarations"]);
    assert.deepEqual(statuses(ctx.results), ["ok", "hint"]);
  });

  it("hints when no file matches", () => {
    const ctx = createContext({ projectDir: tempProject() });
    ctx.expectText("eslint.config.*", ["x"]);
    assert.deepEqual(statuses(ctx.results), ["hint"]);
  });
});
