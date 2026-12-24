# Übersicht

Der Agent (`.claude`-Ordner) kann in ein neues Projekt kopiert werden. Danach die Checkliste unter
„Installationsanleitung“ von Hand abarbeiten; die nötigen Konfigurationsdateien liegen als Vorlagen
in `templates/`.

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

### Vorlagen

`templates/` enthält die Konfigurationsdateien, die Hooks und Prüfbefehle im Zielprojekt erwarten:
`eslint.config.mjs`, `.prettierrc.json` und `.prettierignore`.

# Installationsanleitung - .claude in ein neues Projekt übernehmen

Der Ordner `.claude` enthält nur relative Pfade (Hooks über `$CLAUDE_PROJECT_DIR`) und kann
komplett kopiert werden. Voraussetzung ist Node.js ab Version 20.

**Ablauf:**

1. `.claude` ins Zielprojekt kopieren (ohne `settings.local.json`).
2. Falls noch keine `package.json` existiert: `npm init -y`.
3. **Scripts in `package.json`** ergänzen (von `CLAUDE.md` als Prüfbefehle verlangt):

   ```json
   "scripts": {
     "lint": "eslint .",
     "lint:fix": "eslint . --fix",
     "test:hooks": "node --test .claude/hooks",
     "format": "prettier --write .",
     "format:check": "prettier --check ."
   }
   ```

4. **ESLint und Prettier installieren**, sonst melden die Hooks „… ist im Projekt nicht
   eingerichtet“:

   ```sh
   npm install --save-dev eslint @eslint/js globals prettier
   ```

   Für TypeScript zusätzlich `typescript` und `typescript-eslint`, eingetragen in
   `eslint.config.mjs`.

5. **Vorlagen ins Projektverzeichnis kopieren**, sofern dort noch keine eigene Konfiguration liegt:
   - `templates/eslint.config.mjs` → enthält die Regeln, die
     `rules/coding-styles/code-style-javascript.md` verlangt (`func-style`,
     `no-inner-declarations`). Bei eigener Konfiguration diese beiden Regeln übernehmen.
   - `templates/.prettierrc.json` (leer = Prettier-Standardstil) und `templates/.prettierignore`.

6. **`.gitignore`-Einträge**, damit lokale Einstellungen und Logs nicht ins Repo kommen:

   ```gitignore
   # Claude Code
   .claude/settings.local.json
   .claude/logs/
   ```

7. **Projektspezifisch anpassen:**
   - `settings.json` → `permissions.allow`: `npx ng *` und `ng *` sind nur für
     Angular-Projekte sinnvoll.
   - `rules/coding-styles/code-style-comments.md` nennt die Ordner `src/` und `scripts/`. Bei
     anderer Ordnerstruktur anpassen.

Kontrolle: `npm run test:hooks`, `npm run lint` und `npm run format:check` müssen fehlerfrei
durchlaufen.
