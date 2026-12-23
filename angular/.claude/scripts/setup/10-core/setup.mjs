// ========================================================================================
//  Beschreibung:
//
//  - Setup-Modul „Claude-Grundausstattung“: .gitignore-Einträge für lokale Claude-Dateien,
//  npm-Scripts für das Setup selbst und Hinweise auf projektspezifische Stellen in .claude.
// ========================================================================================

export const title = "Claude-Grundausstattung";

export function run(ctx) {
  ctx.ensureGitignore([".claude/settings.local.json", ".claude/logs/"]);
  ctx.ensureScripts({
    "setup:claude": "node .claude/scripts/setup/setup.mjs",
    "test:setup": "node --test .claude/scripts",
  });

  const settings = ctx.readText(".claude/settings.json") ?? "";
  if (/\bng \*/.test(settings) && !ctx.exists("angular.json")) {
    ctx.hint(
      '.claude/settings.json erlaubt "ng *"-Befehle, aber es gibt kein angular.json → ggf. entfernen',
    );
  }
  for (const dir of ["src", "scripts"]) {
    if (!ctx.exists(dir)) {
      ctx.hint(
        `Ordner ${dir}/ fehlt → Ordnerliste in .claude/rules/coding-styles/code-style-comments.md prüfen`,
      );
    }
  }
}
