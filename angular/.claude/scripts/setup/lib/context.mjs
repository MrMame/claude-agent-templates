// ========================================================================================
//  Beschreibung:
//
//  - Gemeinsame Werkzeuge für die Setup-Module (../NN-name/setup.mjs). Ein Modul bekommt
//  über createContext() ein ctx-Objekt und schreibt nie selbst Dateien, sondern nutzt nur
//  diese Werkzeuge. Dadurch gelten für alle Module dieselben Regeln:
//    - nie überschreiben, nur Fehlendes ergänzen,
//    - im Prüfmodus (check) nichts schreiben, Fehlendes als „missing“ melden,
//    - jedes Ergebnis landet als { status, text } in ctx.results.
//
//  - status: ok | added | missing | hint | error
// ========================================================================================

import {
  copyFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const GITIGNORE_HEADER = "# Claude Code";

export function createContext({ projectDir, moduleDir, check = false }) {
  const state = { projectDir, moduleDir, check, results: [] };
  return {
    projectDir,
    moduleDir,
    check,
    results: state.results,
    ensureScripts(scripts) {
      addMissingScripts(state, scripts);
    },
    ensureGitignore(lines) {
      addMissingGitignoreLines(state, lines);
    },
    ensureFile(target, template, options) {
      copyTemplateIfMissing(state, target, template, options);
    },
    expectText(fileOrPattern, words) {
      checkTextContains(state, fileOrPattern, words);
    },
    ok(text) {
      record(state, "ok", text);
    },
    hint(text) {
      record(state, "hint", text);
    },
    exists(relPath) {
      return existsSync(projectPath(state, relPath));
    },
    readText(relPath) {
      return readTextOrUndefined(projectPath(state, relPath));
    },
    moduleFile(relPath) {
      return join(moduleDir, ...relPath.split("/"));
    },
  };
}

function addMissingScripts(state, scripts) {
  const file = projectPath(state, "package.json");
  const text = readTextOrUndefined(file);
  if (text === undefined) {
    record(state, "hint", "package.json fehlt → npm init -y");
    return;
  }
  const pkg = JSON.parse(text);
  const existing = pkg.scripts ?? {};
  let changed = false;

  for (const [name, command] of Object.entries(scripts)) {
    if (existing[name] === undefined) {
      existing[name] = command;
      changed = true;
      record(state, change(state), `Script ${name}: ${command}`);
    } else if (existing[name] === command) {
      record(state, "ok", `Script ${name}`);
    } else {
      record(
        state,
        "hint",
        `Script ${name} weicht ab: "${existing[name]}" (Vorschlag: "${command}")`,
      );
    }
  }

  if (changed && !state.check) {
    pkg.scripts = existing;
    writeFileSync(file, formatJsonLike(text, pkg));
  }
}

function addMissingGitignoreLines(state, lines) {
  const file = projectPath(state, ".gitignore");
  const text = readTextOrUndefined(file) ?? "";
  const present = new Set(text.split(/\r?\n/).map((line) => line.trim()));
  const missing = lines.filter((line) => !present.has(line));

  lines
    .filter((line) => present.has(line))
    .forEach((line) => record(state, "ok", `.gitignore: ${line}`));
  missing.forEach((line) =>
    record(state, change(state), `.gitignore: ${line}`),
  );

  if (missing.length > 0 && !state.check) {
    const eol = text.includes("\r\n") ? "\r\n" : "\n";
    const separator = text === "" || text.endsWith("\n") ? "" : eol;
    const header = present.has(GITIGNORE_HEADER) ? [] : [GITIGNORE_HEADER];
    const block = [...header, ...missing].join(eol);
    writeFileSync(
      file,
      `${text}${separator}${text === "" ? "" : eol}${block}${eol}`,
    );
  }
}

function copyTemplateIfMissing(
  state,
  target,
  template,
  { alternatives = [] } = {},
) {
  const found = [target, ...alternatives].find((name) =>
    existsSync(projectPath(state, name)),
  );
  if (found) {
    record(state, "ok", `${found} vorhanden`);
    return;
  }
  if (!state.check) copyFileSync(template, projectPath(state, target));
  record(state, change(state), `${target} aus Vorlage`);
}

function checkTextContains(state, fileOrPattern, words) {
  const file = findProjectFile(state, fileOrPattern);
  if (!file) {
    record(
      state,
      "hint",
      `${fileOrPattern} nicht gefunden, Inhalt nicht geprüft`,
    );
    return;
  }
  const text = readFileSync(projectPath(state, file), "utf8");
  for (const word of words) {
    record(
      state,
      text.includes(word) ? "ok" : "hint",
      `${file} enthält ${word}${text.includes(word) ? "" : " nicht"}`,
    );
  }
}

// Unterstützt nur „*“ im Dateinamen auf oberster Ebene, z. B. „eslint.config.*“.
function findProjectFile(state, fileOrPattern) {
  if (!fileOrPattern.includes("*")) {
    return existsSync(projectPath(state, fileOrPattern))
      ? fileOrPattern
      : undefined;
  }
  const escaped = fileOrPattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, "[^/\\\\]*");
  const pattern = new RegExp(`^${escaped}$`);
  return readdirSync(state.projectDir)
    .filter((name) => pattern.test(name))
    .sort()[0];
}

// Einrückung, Zeilenende und abschließenden Umbruch der Originaldatei übernehmen.
function formatJsonLike(original, value) {
  const indent = /^([ \t]+)"/m.exec(original)?.[1] ?? "  ";
  const eol = original.includes("\r\n") ? "\r\n" : "\n";
  const trailing = /\r?\n$/.test(original) ? eol : "";
  return JSON.stringify(value, null, indent).replace(/\n/g, eol) + trailing;
}

function change(state) {
  return state.check ? "missing" : "added";
}

function record(state, status, text) {
  state.results.push({ status, text });
}

function projectPath(state, relPath) {
  return join(state.projectDir, ...relPath.split("/"));
}

function readTextOrUndefined(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}
