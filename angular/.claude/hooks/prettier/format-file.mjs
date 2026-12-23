// ========================================================================================
//  Beschreibung:
//
//  - PostToolUse-Hook für Edit/Write: formatiert die geänderte Datei mit dem Prettier des
//  Projekts (node_modules/prettier, direkt über node gestartet, ohne npx). Dateitypen, die
//  Prettier nicht kennt, überspringt es still (--ignore-unknown); .prettierignore und
//  .gitignore gelten automatisch.
//
//  - Hat Prettier die Datei verändert, bekommt Claude das als Kontext mitgeteilt, damit es
//  sie vor dem nächsten Edit neu liest. Kann Prettier die Datei nicht formatieren (z. B.
//  Syntaxfehler), gibt es eine Meldung, aber kein „block“: Code-Fehler meldet der Lint-Hook.
//
//  - Fehlt Prettier, passt die Version nicht oder fehlt die Konfiguration
//  (./prettier-status.mjs), wird nicht formatiert. Stattdessen erscheint je Sitzung und Grund
//  einmal eine Meldung für den Nutzer, und Claude wird gebeten, darauf hinzuweisen.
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
import { prettierStatus } from "./prettier-status.mjs";

const FORMAT_TIMEOUT_MS = 25_000;
const HINT_PREFIX = "claude-prettier-hint";

try {
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const projectDir =
    process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const filePath = input.tool_input?.file_path;
  const target = filePath ? resolve(projectDir, filePath) : "";

  const before =
    target && isInside(projectDir, target) ? readText(target) : undefined;

  if (before !== undefined) {
    const status = prettierStatus(projectDir);
    if (status.ok) {
      const shownPath = relative(projectDir, target).replace(/\\/g, "/");
      const result = runPrettier(status.bin, projectDir, target);
      reportFormat(result, shownPath, before !== readText(target));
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

function runPrettier(bin, projectDir, target) {
  return spawnSync(
    process.execPath,
    [
      bin,
      "--write",
      "--ignore-unknown",
      "--no-color",
      "--log-level",
      "warn",
      target,
    ],
    {
      cwd: projectDir,
      encoding: "utf8",
      timeout: FORMAT_TIMEOUT_MS,
    },
  );
}

// Prettier-Exitcodes: 0 = ok, 2 = Fehler (z. B. Syntaxfehler, ungültige Konfiguration).
function reportFormat(result, shownPath, changed) {
  if (result.status === 0) {
    if (changed) {
      print(
        context(
          `Prettier hat ${shownPath} umformatiert. Lies die Datei vor dem nächsten Edit neu.`,
        ),
      );
    }
    return;
  }
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  print({
    systemMessage: `Prettier-Hook: ${shownPath} konnte nicht formatiert werden.`,
    ...context(
      `Prettier ist abgebrochen (Exitcode ${result.status ?? "Timeout"}):\n${output}`,
    ),
  });
}

function reportProblem({ message, hint }) {
  print({
    systemMessage: `Prettier-Hook: ${message} Abhilfe: ${hint}`,
    ...context(
      `Der Prettier-Hook konnte die Datei nicht formatieren: ${message} ` +
        `Weise den Nutzer in deiner Antwort darauf hin und schlage vor: ${hint}`,
    ),
  });
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}
