// ========================================================================================
//  Beschreibung:
//
//  - Reine Prüffunktion für den Hook ./format-file.mjs: Ist Prettier in passender Version
//  installiert und gibt es eine Prettier-Konfiguration im Projekt?
//
//  - „Passend“ heißt wie beim Lint-Hook: Die Hauptversion in node_modules/prettier stimmt mit
//  der ersten Zahl der Versionsangabe in package.json überein. Prettier selbst wird dafür
//  nicht gestartet.
// ========================================================================================

import { existsSync } from "node:fs";
import { join } from "node:path";
import { declaredMajor, majorOf, readJson } from "../lib/packages.mjs";

const CONFIG_EXTENSIONS = ["js", "mjs", "cjs", "ts", "mts", "cts"];
export const CONFIG_FILES = [
  ".prettierrc",
  ...["json", "json5", "yaml", "yml", "toml", ...CONFIG_EXTENSIONS].map(
    (ext) => `.prettierrc.${ext}`,
  ),
  ...CONFIG_EXTENSIONS.map((ext) => `prettier.config.${ext}`),
];
const DEFAULT_BIN = "bin/prettier.cjs";

// Liefert { ok: true, bin } oder { ok: false, reason, message, hint }.
export function prettierStatus(projectDir) {
  const packageJson = readJson(join(projectDir, "package.json"));
  const declared = declaredMajor(packageJson, "prettier");
  const installedPackage = readJson(
    join(projectDir, "node_modules", "prettier", "package.json"),
  );
  const installed = majorOf(installedPackage?.version);

  if (installed === undefined) {
    return declared === undefined
      ? problem(
          "missing",
          "Prettier ist im Projekt nicht eingerichtet.",
          "npm install --save-dev prettier",
        )
      : problem(
          "not-installed",
          `Prettier ${declared} steht in package.json, ist aber nicht installiert.`,
          "npm install",
        );
  }
  if (declared !== undefined && declared !== installed) {
    return problem(
      "version",
      `Installiertes Prettier ${installed} passt nicht zur Angabe ${declared} in package.json.`,
      "npm install",
    );
  }
  if (!hasConfig(projectDir, packageJson)) {
    return problem(
      "config",
      "Keine Prettier-Konfiguration im Projektordner gefunden.",
      ".prettierrc.json anlegen",
    );
  }
  return {
    ok: true,
    bin: join(
      projectDir,
      "node_modules",
      "prettier",
      ...binOf(installedPackage).split("/"),
    ),
  };
}

function hasConfig(projectDir, packageJson) {
  return (
    packageJson?.prettier !== undefined ||
    CONFIG_FILES.some((file) => existsSync(join(projectDir, file)))
  );
}

// Das bin-Feld ist ein String oder ein Objekt { prettier: '...' }.
function binOf(installedPackage) {
  const bin = installedPackage?.bin;
  const path = typeof bin === "string" ? bin : bin?.prettier;
  return String(path ?? DEFAULT_BIN).replace(/^\.\//, "");
}

function problem(reason, message, hint) {
  return { ok: false, reason, message, hint };
}
