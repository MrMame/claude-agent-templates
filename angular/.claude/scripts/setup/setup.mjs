// ========================================================================================
//  Beschreibung:
//
//  - Hauptskript des Setups: richtet ein Projekt für den kopierten .claude-Ordner ein.
//    D.h. es werden fehlende Dateien ergänzt, (z. B. .gitignore, package.json, eslint.config.mjs, .prettierrc.json)
//    Ound/oder werden Hinweise ausgegeben, wenn für den .claude notwendige Abhängigkeiten fehlen
//    oder nicht passen.
//
//  Aufruf: node .claude/scripts/setup/setup.mjs [--check] [--list] [--only <name>]
//    --check        nichts schreiben, nur melden; Exitcode 1, wenn etwas fehlt
//    --list         gefundene Module nur auflisten
//    --only <name>  nur Module, deren Ordnername <name> enthält
//
//  - Module: jeder Unterordner mit setup.mjs (außer lib/ und Ordnern mit „_“ am Anfang),
//  alphabetisch nach Ordnername, z. B. 10-core, 20-hooks, 30-eslint. Ein Modul exportiert
//  `title` und `run(ctx)`; ctx kommt aus ./lib/context.mjs.
//
//  - Fehler eines Moduls stoppen die übrigen nicht; sie führen am Ende zu Exitcode 1.
// ========================================================================================

import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createContext } from "./lib/context.mjs";

// Konstanten stehen vor dem Hauptablauf, weil er sie sofort nutzt.
const SETUP_DIR = dirname(fileURLToPath(import.meta.url));
// .claude/scripts/setup → drei Ebenen höher liegt das Projekt, egal von wo gestartet wird.
const PROJECT_DIR = resolve(SETUP_DIR, "..", "..", "..");
const SKIPPED_DIRS = new Set(["lib", "node_modules"]);
const ICONS = { ok: "✔", added: "+", missing: "○", hint: "!", error: "✖" };
const LABELS = { missing: "fehlt: " };

if (isEntryPoint()) {
  process.exitCode = await main(process.argv.slice(2));
}

export async function main(
  argv,
  { setupDir = SETUP_DIR, projectDir = PROJECT_DIR, log = console.log } = {},
) {
  const options = parseArgs(argv);
  if (options.error) {
    log(`✖ ${options.error}`);
    return 2;
  }

  const modules = findModules(setupDir).filter(
    (name) => !options.only || name.includes(options.only),
  );
  if (options.list) {
    modules.forEach((name) => log(name));
    return 0;
  }
  if (!existsSync(join(projectDir, "package.json"))) {
    log(`✖ Keine package.json in ${projectDir} → zuerst: npm init -y`);
    return 1;
  }

  log(`Setup für ${projectDir}${options.check ? " (nur prüfen)" : ""}`);
  const all = [];
  for (const name of modules) {
    const results = await runModule(
      join(setupDir, name),
      projectDir,
      options.check,
    );
    log(`\n── ${name}${results.title ? ` (${results.title})` : ""} ──`);
    results.items.forEach((item) =>
      log(`  ${ICONS[item.status]} ${LABELS[item.status] ?? ""}${item.text}`),
    );
    all.push(...results.items.map((item) => ({ ...item, module: name })));
  }
  return summarize(all, options.check, log);
}

async function runModule(moduleDir, projectDir, check) {
  const ctx = createContext({ projectDir, moduleDir, check });
  let title;
  try {
    const mod = await import(pathToFileURL(join(moduleDir, "setup.mjs")).href);
    title = mod.title;
    await mod.run(ctx);
  } catch (error) {
    ctx.results.push({
      status: "error",
      text: `Modul abgebrochen: ${error?.message ?? error}`,
    });
  }
  return { title, items: ctx.results };
}

function summarize(all, check, log) {
  const counts = Object.fromEntries(
    Object.keys(ICONS).map((status) => [status, 0]),
  );
  all.forEach((item) => (counts[item.status] += 1));
  const open = all.filter((item) =>
    ["hint", "error", "missing"].includes(item.status),
  );

  log(
    `\n${counts.ok} ok, ${check ? `${counts.missing} fehlend` : `${counts.added} ergänzt`}, ` +
      `${counts.hint} Hinweise, ${counts.error} Fehler`,
  );
  if (open.length > 0) {
    log("\nOffen:");
    open.forEach((item) =>
      log(`  ${ICONS[item.status]} [${item.module}] ${item.text}`),
    );
  }
  return counts.error > 0 || (check && counts.missing > 0) ? 1 : 0;
}

export function findModules(setupDir) {
  return readdirSync(setupDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith("_") &&
        !SKIPPED_DIRS.has(entry.name),
    )
    .filter((entry) => existsSync(join(setupDir, entry.name, "setup.mjs")))
    .map((entry) => entry.name)
    .sort();
}

function parseArgs(argv) {
  const options = { check: false, list: false, only: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") options.check = true;
    else if (arg === "--list") options.list = true;
    else if (arg === "--only" && argv[i + 1]) options.only = argv[(i += 1)];
    else
      return {
        error: `Unbekanntes Argument: ${arg} (erlaubt: --check, --list, --only <name>)`,
      };
  }
  return options;
}

function isEntryPoint() {
  return (
    Boolean(process.argv[1]) &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  );
}
