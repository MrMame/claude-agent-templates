import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatLine, LINE, shortSession } from "./line-format.mjs";

const STAMP = "2026-12-23 09:40:19";

describe("formatLine", () => {
  it("writes time, short session, padded kind and detail", () => {
    const line = formatLine({
      stamp: STAMP,
      session: "28a5a292-1b1c-4cc3",
      kind: "Read",
      detail: "src/app/app.ts",
    });
    assert.equal(
      line,
      "2026-12-23 09:40:19  28a5a292  Read     src/app/app.ts",
    );
  });

  it("marks subagent lines with [sub]", () => {
    const line = formatLine({
      stamp: STAMP,
      session: "28a5a292",
      sub: true,
      kind: "Grep",
    });
    assert.equal(line, "2026-12-23 09:40:19  28a5a292  [sub] Grep     ");
  });

  it("keeps kinds longer than the padding unchanged", () => {
    const line = formatLine({
      stamp: STAMP,
      session: "x",
      kind: "AskUserQuestion",
      detail: "Plan",
    });
    assert.equal(line, "2026-12-23 09:40:19  x-------  AskUserQuestion Plan");
  });
});

describe("shortSession", () => {
  it("cuts to 8 characters and pads missing ids with dashes", () => {
    assert.equal(shortSession("3e280aae-1a26-4591"), "3e280aae");
    assert.equal(shortSession(undefined), "--------");
  });
});

describe("LINE", () => {
  for (const [name, entry, expected] of [
    [
      "plain line",
      { session: "3e280aae", kind: "Bash", detail: "(Run tests) npm run test" },
      [STAMP, "3e280aae", undefined, "Bash", "(Run tests) npm run test"],
    ],
    [
      "subagent line",
      { session: "3e280aae", sub: true, kind: "Read", detail: "a.ts" },
      [STAMP, "3e280aae", "[sub] ", "Read", "a.ts"],
    ],
    [
      "line without detail",
      { session: "3e280aae", kind: "STOP" },
      [STAMP, "3e280aae", undefined, "STOP", ""],
    ],
    [
      "missing session id",
      { session: "", kind: "PROMPT", detail: "hi" },
      [STAMP, "--------", undefined, "PROMPT", "hi"],
    ],
  ]) {
    it(`reads back what formatLine wrote: ${name}`, () => {
      const match = LINE.exec(formatLine({ stamp: STAMP, ...entry }));
      assert.deepEqual(match?.slice(1), expected);
    });
  }

  it("rejects lines without session column", () => {
    assert.equal(LINE.exec("2026-10-31 07:28:00  Edit    docs/x.md"), null);
  });
});
