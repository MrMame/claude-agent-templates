// ========================================================================================
//  Beschreibung:
//
//  - Setup-Modul „Prettier“: npm-Scripts format/format:check, .prettierrc.json aus Vorlage
//  (nur wenn keine andere Prettier-Konfiguration existiert) und .prettierignore aus Vorlage.
//
//  - Installiert nichts: Ob Prettier passend installiert ist, prüft dieselbe Funktion wie der
//  Prettier-Hook (prettierStatus); fehlt etwas, gibt es nur einen Hinweis mit dem Befehl.
// ========================================================================================

import {
  CONFIG_FILES,
  prettierStatus,
} from "../../../hooks/prettier/prettier-status.mjs";

export const title = "Prettier";

const CONFIG_TARGET = ".prettierrc.json";

export function run(ctx) {
  ctx.ensureScripts({
    format: "prettier --write .",
    "format:check": "prettier --check .",
  });
  ctx.ensureFile(CONFIG_TARGET, ctx.moduleFile("templates/.prettierrc.json"), {
    alternatives: CONFIG_FILES.filter((file) => file !== CONFIG_TARGET),
  });
  ctx.ensureFile(
    ".prettierignore",
    ctx.moduleFile("templates/.prettierignore"),
  );

  const status = prettierStatus(ctx.projectDir);
  if (status.ok) {
    ctx.ok("Prettier installiert, Version passt zu package.json");
  } else if (status.reason !== "config") {
    // 'config' meldet bereits ensureFile oben.
    ctx.hint(`${status.message} → ${status.hint}`);
  }
}
