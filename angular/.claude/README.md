# Übersicht

Der Agent (.claude Ordner) kann in ein neues projekt kopiert werden. Anschliessend muss das scripts/setup Skript ausgeführt werden. Es prüft, ob alle für den Agenten notwendigen Abhängigkeiten vorhanden sind und korrekt eingerichtet.

## Features

### HOOK:Log-Activity

Loggt die Aktivität der Claude-Sitzung in ~/.claude/logs/<Projektordner>/activity.log.
Das Log liegt bewusst außerhalb des Projekts, damit es nie in ein Repo gelangt.

### HOOK:Linter

PostToolUse-Hook für Edit/Write (`hooks/linter/lint-file.mjs`): lintet jede geänderte
JS/TS-Datei mit dem ESLint aus `node_modules`. Fehler gehen an Claude zurück, das sie korrigiert.
Fehlt ESLint, passt die Hauptversion nicht zu `package.json`, fehlt `eslint.config.*` oder (bei
`.ts`) `typescript-eslint`, wird nicht gelintet, sondern einmal pro Sitzung ein Hinweis angezeigt.

### HOOK:Prettier

PostToolUse-Hook für Edit/Write (`hooks/prettier/format-file.mjs`): formatiert jede geänderte
Datei mit dem Prettier aus `node_modules`. Dateitypen, die Prettier nicht kennt, werden still
übersprungen; `.prettierignore` und `.gitignore` gelten. Hat Prettier umformatiert, erfährt Claude
das als Kontext. Fehlt Prettier, passt die Hauptversion nicht zu `package.json` oder fehlt eine
Prettier-Konfiguration, wird nicht formatiert, sondern einmal pro Sitzung ein Hinweis angezeigt.
Gemeinsame Helfer beider Hooks liegen in `hooks/lib/`.

### SCRIPTS:Setup

NPM setup:claude prüft, ob alle Abhängigkeiten und konfigurationenen für diesen .claude Konfiguration
vorhanden und eingerichtet sind. Das Setup Script kann beliebig oft ausgeführt werden, da es nur informationen ausgibt und keine Änderungen durchführt.

# Installationsanleitung - .claude in ein neues Projekt übernehmen

Der Ordner `.claude` enthält nur relative Pfade (Hooks über `$CLAUDE_PROJECT_DIR`) und kann
komplett kopiert werden. Voraussetzung ist Node.js ab Version 20.

**Ablauf:**

1. `.claude` ins Zielprojekt kopieren (ohne `settings.local.json`).
2. Falls noch keine `package.json` existiert: `npm init -y`.
3. `node .claude/scripts/setup/setup.mjs` ausführen.
4. Die Hinweise unter „Offen“ abarbeiten, z. B. `npm install --save-dev eslint @eslint/js globals prettier`.
5. Kontrolle: `npm run setup:claude -- --check` zeigt nur noch Hinweise, nichts Fehlendes.

Optionen: `--check` (nichts schreiben, Exitcode 1 wenn etwas fehlt), `--list` (Module
auflisten), `--only <name>` (nur passende Module, z. B. `--only eslint`).

Das Setup überschreibt nie etwas. Es ergänzt nur Fehlendes und ist beliebig oft ausführbar.

### Neues Setup-Modul anlegen

Jeder Unterordner von `scripts/setup/` mit einer `setup.mjs` ist ein Modul. Die Module laufen
alphabetisch nach Ordnername; die Zahl am Anfang legt die Reihenfolge fest. `lib/` und Ordner mit
`_` am Anfang (z. B. `_50-playwright`) werden übersprungen.

```js
// scripts/setup/50-playwright/setup.mjs
export const title = "Playwright";

export function run(ctx) {
  ctx.ensureScripts({ e2e: "playwright test" });
  ctx.ensureFile(
    "playwright.config.ts",
    ctx.moduleFile("templates/playwright.config.ts"),
  );
  if (!ctx.exists("node_modules/@playwright/test")) {
    ctx.hint("Playwright fehlt → npm install --save-dev @playwright/test");
  }
}
```

Module schreiben keine Dateien selbst, sondern nutzen nur `ctx` (`scripts/setup/lib/context.mjs`).
Damit gelten `--check` und „nie überschreiben“ automatisch.

| Werkzeug                                         | Verhalten                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| `ensureScripts(map)`                             | Fehlende `package.json`-Scripts ergänzen; abweichende Werte bleiben, Hinweis |
| `ensureGitignore(lines)`                         | Fehlende Zeilen unter `# Claude Code` anhängen                               |
| `ensureFile(target, template, { alternatives })` | Vorlage kopieren, wenn weder `target` noch eine Alternative existiert        |
| `expectText(fileOrPattern, words)`               | Prüfen, ob die Wörter in der Datei stehen (`*` im Namen erlaubt)             |
| `ok(text)`, `hint(text)`                         | Ergebnis bzw. Hinweis ausgeben                                               |
| `exists(rel)`, `readText(rel)`                   | Datei im Projekt prüfen bzw. lesen                                           |
| `moduleFile(rel)`                                | Pfad innerhalb des Modulordners, z. B. für Vorlagen                          |
| `projectDir`, `check`                            | Projektordner, Prüfmodus (nur lesen)                                         |

Zu jedem Modul gehört eine `setup.test.mjs` (Hilfen in `lib/test-project.mjs`), geprüft mit
`npm run test:setup`.

### Was das Setup einrichtet

Die folgenden Punkte erledigt bzw. prüft das Setup. Sie stehen hier als Beschreibung, falls man
sie von Hand nachvollziehen will:

1. **`package.json` mit diesen Scripts** (von `CLAUDE.md` als Prüfbefehle verlangt):

   ```json
   "scripts": {
     "lint": "eslint .",
     "lint:fix": "eslint . --fix",
     "test:hooks": "node --test .claude/hooks",
     "test:setup": "node --test .claude/scripts",
     "setup:claude": "node .claude/scripts/setup/setup.mjs",
     "format": "prettier --write .",
     "format:check": "prettier --check ."
   }
   ```

2. **ESLint installieren** (prüft das Setup nur, installiert wird von Hand), sonst meldet der Lint-Hook „ESLint ist im Projekt nicht eingerichtet“:

   ```sh
   npm install --save-dev eslint @eslint/js globals
   ```

   Für TypeScript zusätzlich `typescript` und `typescript-eslint`, eingetragen in
   `eslint.config.mjs`.

3. **`eslint.config.mjs`** mit den Regeln, die `rules/coding-styles/code-style-javascript.md`
   verlangt:

   ```js
   rules: {
     'func-style': ['error', 'declaration', { allowArrowFunctions: false }],
     'no-inner-declarations': ['error', 'both'],
   },
   ```

4. **Prettier installieren** (prüft das Setup nur), sonst meldet der Prettier-Hook „Prettier ist im Projekt nicht eingerichtet“:

   ```sh
   npm install --save-dev prettier
   ```

5. **`.prettierrc.json`** (leer = Prettier-Standardstil, nur wenn keine andere Prettier-Konfiguration existiert) und **`.prettierignore`** (`package-lock.json`).

6. **`.gitignore`-Einträge**, damit lokale Einstellungen und Logs nicht ins Repo kommen:

   ```gitignore
   .claude/settings.local.json
   .claude/logs/
   ```

Das Setup weist zusätzlich auf diese Stellen hin:

- `settings.json` → `permissions.allow`: `npx ng *` und `ng *` sind nur für Angular-Projekte
  sinnvoll.
- `rules/coding-styles/code-style-comments.md` nennt die Ordner `src/` und `scripts/`. Bei
  anderer Ordnerstruktur anpassen.

Kontrolle: `npm run test:hooks`, `npm run test:setup`, `npm run lint` und `npm run format:check` müssen fehlerfrei
durchlaufen.
