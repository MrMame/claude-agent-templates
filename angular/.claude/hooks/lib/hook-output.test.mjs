// ========================================================================================
//  Beschreibung:
//
//  - Tests für ./hook-output.mjs.
// ========================================================================================

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { context, firstTimeThisSession, isInside } from "./hook-output.mjs";

const sessionId = `test-${randomUUID()}`;
after(() =>
  rmSync(join(tmpdir(), `claude-test-hint-${sessionId}-demo`), { force: true }),
);

describe("context", () => {
  it("wraps text as PostToolUse additionalContext", () => {
    assert.deepEqual(context("x"), {
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: "x",
      },
    });
  });
});

describe("firstTimeThisSession", () => {
  it("is true only on the first call per session and reason", () => {
    assert.equal(
      firstTimeThisSession("claude-test-hint", sessionId, "demo"),
      true,
    );
    assert.equal(
      firstTimeThisSession("claude-test-hint", sessionId, "demo"),
      false,
    );
  });
});

describe("isInside", () => {
  const root = join(tmpdir(), "project");
  it("accepts files below the directory", () =>
    assert.equal(isInside(root, join(root, "src", "a.js")), true));
  it("rejects the directory itself", () =>
    assert.equal(isInside(root, root), false));
  it("rejects files outside", () =>
    assert.equal(isInside(root, join(tmpdir(), "other", "a.js")), false));
});
