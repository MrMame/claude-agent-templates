// ========================================================================================
//  Beschreibung:
//
//  - Gemeinsame Helfer der Hooks für package.json-Dateien: JSON lesen, Hauptversion aus einer
//  Versionsangabe ermitteln, deklarierte Hauptversion eines Pakets finden.
//
//  - „Hauptversion“ ist bewusst einfach die erste Zahl der Angabe (z. B. "^10.17.0" → 10).
// ========================================================================================

import { readFileSync } from "node:fs";

// Liefert die Hauptversion von `name` aus devDependencies bzw. dependencies.
export function declaredMajor(packageJson, name) {
  const range =
    packageJson?.devDependencies?.[name] ?? packageJson?.dependencies?.[name];
  return majorOf(range);
}

export function majorOf(version) {
  const match = /(\d+)/.exec(String(version ?? ""));
  return match ? Number(match[1]) : undefined;
}

export function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}
