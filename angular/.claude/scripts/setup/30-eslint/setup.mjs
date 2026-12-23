// ========================================================================================
//  Beschreibung:
//
//  - Setup-Modul „ESLint“: npm-Scripts lint/lint:fix, eslint.config.mjs aus Vorlage (nur wenn
//  keine eslint.config.* existiert), Prüfung der Stilregeln aus
//  .claude/rules/coding-styles/code-style-javascript.md.
//
//  - Installiert nichts: Ob ESLint passend installiert ist, prüft dieselbe Funktion wie der
//  Lint-Hook (eslintStatus); fehlt etwas, gibt es nur einen Hinweis mit dem Befehl.
// ========================================================================================

import { eslintStatus } from "../../../hooks/linter/eslint-status.mjs";

export const title = "ESLint";

const CONFIG_ALTERNATIVES = ["js", "cjs", "ts", "mts", "cts"].map(
  (ext) => `eslint.config.${ext}`,
);
const REQUIRED_RULES = ["func-style", "no-inner-declarations"];

export function run(ctx) {
  ctx.ensureScripts({ lint: "eslint .", "lint:fix": "eslint . --fix" });
  ctx.ensureFile(
    "eslint.config.mjs",
    ctx.moduleFile("templates/eslint.config.mjs"),
    {
      alternatives: CONFIG_ALTERNATIVES,
    },
  );
  // Im Prüfmodus kann die Konfig noch fehlen; das hat ensureFile schon gemeldet.
  if (
    ["eslint.config.mjs", ...CONFIG_ALTERNATIVES].some((file) =>
      ctx.exists(file),
    )
  ) {
    ctx.expectText("eslint.config.*", REQUIRED_RULES);
  }

  const status = eslintStatus(ctx.projectDir, "js");
  if (status.ok) {
    ctx.ok("ESLint installiert, Version passt zu package.json");
  } else if (status.reason !== "config") {
    // 'config' meldet bereits ensureFile oben.
    ctx.hint(`${status.message} → ${status.hint}`);
  }
}
