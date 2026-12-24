// ========================================================================================
//  Beschreibung:
//
//  - Reine Prüffunktionen für den Hook ./lint-file.mjs: Ist die Datei lintbar, ist ESLint
//  in passender Version installiert, ist TypeScript-Linting eingerichtet?
//
//  - „Passend“ heißt bewusst einfach: Die Hauptversion in node_modules/eslint stimmt mit der
//  ersten Zahl der Versionsangabe in package.json überein (z. B. "^10.17.0" → 10). Gelesen
//  werden nur zwei kleine package.json-Dateien, ESLint selbst wird dafür nicht gestartet.
// ========================================================================================

import { existsSync } from "node:fs";
import { extname, join } from "node:path";
import {
  declaredMajor as declaredMajorOf,
  majorOf,
  readJson,
} from "../lib/packages.mjs";

export { majorOf };

export const JS_EXTENSIONS = [".js", ".mjs", ".cjs", ".jsx"];
export const TS_EXTENSIONS = [".ts", ".mts", ".cts", ".tsx"];
const CONFIG_FILES = ["js", "mjs", "cjs", "ts", "mts", "cts"].map(
  (ext) => `eslint.config.${ext}`,
);
const TS_PLUGINS = ["typescript-eslint", "@typescript-eslint/parser"];

// Liefert 'js', 'ts' oder undefined (nicht lintbar).
export function lintKind(filePath) {
  const ext = extname(String(filePath ?? "")).toLowerCase();
  if (JS_EXTENSIONS.includes(ext)) return "js";
  if (TS_EXTENSIONS.includes(ext)) return "ts";
  return undefined;
}

// Liefert { ok: true, bin } oder { ok: false, reason, hint }.
export function eslintStatus(projectDir, kind) {
  const declared = declaredMajor(readJson(join(projectDir, "package.json")));
  const installed = majorOf(
    readJson(join(projectDir, "node_modules", "eslint", "package.json"))
      ?.version,
  );

  if (installed === undefined) {
    return declared === undefined
      ? problem(
          "missing",
          "ESLint ist im Projekt nicht eingerichtet.",
          "npm install --save-dev eslint @eslint/js globals",
        )
      : problem(
          "not-installed",
          `ESLint ${declared} steht in package.json, ist aber nicht installiert.`,
          "npm install",
        );
  }
  if (declared !== undefined && declared !== installed) {
    return problem(
      "version",
      `Installiertes ESLint ${installed} passt nicht zur Angabe ${declared} in package.json.`,
      "npm install",
    );
  }
  if (!CONFIG_FILES.some((file) => existsSync(join(projectDir, file)))) {
    return problem(
      "config",
      "Keine eslint.config.* im Projektordner gefunden.",
      "eslint.config.mjs anlegen",
    );
  }
  if (
    kind === "ts" &&
    !TS_PLUGINS.some((name) =>
      existsSync(join(projectDir, "node_modules", name)),
    )
  ) {
    return problem(
      "typescript",
      "TypeScript-Linting ist nicht eingerichtet (typescript-eslint fehlt).",
      "npm install --save-dev typescript typescript-eslint und in eslint.config.mjs eintragen",
    );
  }
  return {
    ok: true,
    bin: join(projectDir, "node_modules", "eslint", "bin", "eslint.js"),
  };
}

export function declaredMajor(packageJson) {
  return declaredMajorOf(packageJson, "eslint");
}

function problem(reason, message, hint) {
  return { ok: false, reason, message, hint };
}
