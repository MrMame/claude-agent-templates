// ========================================================================================
//  Beschreibung:
//
//  - PostToolUse-Hook für Edit/Write: lintet die geänderte JS/TS-Datei mit dem ESLint des
//  Projekts (node_modules/eslint, direkt über node gestartet, ohne npx).
//
//  - Fehler: decision "block" → Claude bekommt die ESLint-Ausgabe und korrigiert sie.
//  Nur Warnungen: werden Claude als Kontext mitgegeben.
//
//  - Fehlt ESLint, passt die Version nicht oder fehlt TypeScript-Linting (./eslint-status.mjs),
//  wird nicht gelintet. Stattdessen erscheint eine Meldung für den Nutzer und Claude wird
//  gebeten, darauf hinzuweisen; je Sitzung und Grund nur einmal, damit nichts zugespammt wird.
//
//  - Blockiert die Sitzung nie durch eigene Fehler: Im Zweifel endet der Hook still mit 0.
// ========================================================================================

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import {
  context,
  firstTimeThisSession,
  isInside,
  print,
} from "../lib/hook-output.mjs";
import { eslintStatus, lintKind } from "./eslint-status.mjs";

const HINT_PREFIX = "claude-lint-hint";

const LINT_TIMEOUT_MS = 25_000;

try {
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const projectDir =
    process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const filePath = input.tool_input?.file_path;
  const kind = lintKind(filePath);
  const target = filePath ? resolve(projectDir, filePath) : "";

  if (kind && isInside(projectDir, target)) {
    const status = eslintStatus(projectDir, kind);
    if (status.ok) {
      const shownPath = relative(projectDir, target).replace(/\\/g, "/");
      reportLint(runEslint(status.bin, projectDir, target), shownPath);
    } else if (
      firstTimeThisSession(HINT_PREFIX, input.session_id, status.reason)
    ) {
      reportProblem(status);
    }
  }
} catch {
  // Der Hook darf die Sitzung nie stören.
}
process.exit(0);

function runEslint(bin, projectDir, target) {
  return spawnSync(process.execPath, [bin, "--no-warn-ignored", target], {
    cwd: projectDir,
    encoding: "utf8",
    timeout: LINT_TIMEOUT_MS,
  });
}

// ESLint-Exitcodes: 0 = keine Fehler (evtl. Warnungen), 1 = Lint-Fehler, 2 = Konfig/Absturz.
function reportLint(result, shownPath) {
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  if (result.status === 1) {
    print({
      decision: "block",
      reason: `ESLint meldet Fehler in ${shownPath}:\n${output}`,
    });
  } else if (result.status === 0 && output) {
    print(context(`ESLint-Warnungen in ${shownPath}:\n${output}`));
  } else if (result.status !== 0) {
    print({
      systemMessage: `Lint-Hook: ESLint konnte ${shownPath} nicht prüfen.`,
      ...context(
        `ESLint ist abgebrochen (Exitcode ${result.status ?? "Timeout"}):\n${output}`,
      ),
    });
  }
}

function reportProblem({ message, hint }) {
  print({
    systemMessage: `Lint-Hook: ${message} Abhilfe: ${hint}`,
    ...context(
      `Der Lint-Hook konnte die Datei nicht prüfen: ${message} ` +
        `Weise den Nutzer in deiner Antwort darauf hin und schlage vor: ${hint}`,
    ),
  });
}
