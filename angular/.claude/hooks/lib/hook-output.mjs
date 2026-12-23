// ========================================================================================
//  Beschreibung:
//
//  - Gemeinsame Helfer für die Ausgabe der PostToolUse-Hooks (JSON auf stdout), für Hinweise,
//  die je Sitzung nur einmal erscheinen sollen, und für die Prüfung, ob eine Datei im
//  Projektordner liegt.
// ========================================================================================

import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative } from "node:path";

export function print(payload) {
  process.stdout.write(JSON.stringify(payload));
}

// Text, den Claude nach dem Werkzeugaufruf als zusätzlichen Kontext bekommt.
export function context(text) {
  return {
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext: text,
    },
  };
}

// Merker in tmp: Datei anlegen gelingt nur beim ersten Mal ('wx').
export function firstTimeThisSession(prefix, sessionId, reason) {
  const safeId = String(sessionId ?? "unknown").replace(/[^\w-]/g, "");
  try {
    writeFileSync(join(tmpdir(), `${prefix}-${safeId}-${reason}`), "", {
      flag: "wx",
    });
    return true;
  } catch {
    return false;
  }
}

export function isInside(dir, path) {
  const rel = relative(dir, path);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}
