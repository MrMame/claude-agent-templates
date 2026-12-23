// ========================================================================================
//  Beschreibung:
//
//  - Loggt die Aktivität der Claude-Sitzung in ~/.claude/logs/<Projektordner>/activity.log.
//  Das Log liegt bewusst außerhalb des Projekts, damit es nie in ein Repo gelangt.
//
//  - Kostet keine Tokens und blockiert nie. Siehe ./line-format.mjs.
//
//  - Ein Prüfbefehl, der trotz Fehlern mit Exit-Code 0 endet (z. B. `npm run lint | tail`), wird
//  anhand seiner Ausgabe ebenfalls als FAIL geloggt (./check-output.mjs).
//
//  - Größenprüfung: einmal pro Prompt (UserPromptSubmit), nicht bei jedem Tool-Aufruf. Ist das Log
//  größer als MAX_LOG_BYTES, wird es nach activity.1.log verschoben (ein älteres Archiv wird
//  überschrieben). Belegt so höchstens rund 2 × MAX_LOG_BYTES.
// ========================================================================================

import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, join, relative } from "node:path";
import { isFailedCheck, outputText } from "./check-output.mjs";
import { formatLine } from "./line-format.mjs";

// Konstanten stehen vor dem Hauptablauf, weil er sie sofort nutzt.
const MAX = 120;
const MAX_LOG_BYTES = 5 * 1024 * 1024;

try {
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const projectDir =
    process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const entry = buildEntry(input, projectDir);
  if (entry) {
    const [kind, detail] = entry;
    const line = formatLine({
      stamp: new Date().toLocaleString("sv-SE"),
      session: input.session_id,
      sub: Boolean(input.agent_id),
      kind,
      detail,
    });
    const logDir = join(homedir(), ".claude", "logs", basename(projectDir));
    const logFile = join(logDir, "activity.log");
    mkdirSync(logDir, { recursive: true });
    if (input.hook_event_name === "UserPromptSubmit") {
      rotateIfTooLarge(logFile, join(logDir, "activity.1.log"));
    }
    appendFileSync(logFile, `${line}\n`);
  }
} catch {
  // Logging darf die Sitzung nie stören.
}
process.exit(0);

// Eigenes try: Fehlt das Log noch oder schlägt das Umbenennen fehl, wird trotzdem geloggt.
function rotateIfTooLarge(logFile, archiveFile) {
  try {
    if (statSync(logFile).size > MAX_LOG_BYTES) {
      renameSync(logFile, archiveFile);
    }
  } catch {
    // Kein Log vorhanden oder Datei gesperrt: beim nächsten Prompt erneut versuchen.
  }
}

// Liefert [Art, Detail] für ein Hook-Ereignis oder undefined für unbekannte Ereignisse.
function buildEntry(input, projectDir) {
  switch (input.hook_event_name) {
    case "UserPromptSubmit":
      return ["PROMPT", cut(withoutIdeContext(input.prompt))];
    case "PostToolUse":
      return failedCheck(input)
        ? failure(input, projectDir)
        : [
            input.tool_name,
            describeTool(input.tool_name, input.tool_input, projectDir),
          ];
    case "PostToolUseFailure":
      return failure(input, projectDir);
    case "Stop":
      return ["STOP", "── Antwort fertig ──"];
    default:
      return undefined;
  }
}

function failure(input, projectDir) {
  return [
    "FAIL",
    `${input.tool_name} ${describeTool(input.tool_name, input.tool_input, projectDir)}`,
  ];
}

function failedCheck(input) {
  return (
    input.tool_name === "Bash" &&
    isFailedCheck(input.tool_input?.command, outputText(input.tool_response))
  );
}

function describeTool(name, args = {}, projectDir) {
  switch (name) {
    case "Read":
    case "Edit":
    case "Write":
    case "NotebookEdit":
      return rel(args.file_path ?? args.notebook_path, projectDir);
    case "Bash":
      return `${args.description ? `(${oneLine(args.description)}) ` : ""}${cut(args.command)}`;
    case "Grep":
      return `"${args.pattern}"${args.path ? ` in ${rel(args.path, projectDir)}` : ""}`;
    case "Glob":
      return args.pattern;
    case "Agent":
      return `${args.subagent_type ?? "general-purpose"}: ${cut(args.description)}`;
    case "Skill":
      return `${args.skill}${args.args ? ` ${cut(args.args)}` : ""}`;
    case "WebFetch":
      return args.url;
    case "WebSearch":
      return cut(args.query);
    case "AskUserQuestion":
      return cut(
        (args.questions ?? []).map((question) => question.header).join(", "),
      );
    default: {
      const firstText = Object.values(args).find(
        (value) => typeof value === "string",
      );
      return cut(firstText);
    }
  }
}

function rel(path, projectDir) {
  return path ? relative(projectDir, path).replace(/\\/g, "/") || path : "";
}

function oneLine(text) {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function cut(text) {
  const line = oneLine(text);
  return line.length > MAX ? `${line.slice(0, MAX)}…` : line;
}

// IDE-Kontext (<ide_opened_file>…) entfernen, damit z. B. „/implement-refactor …“ sichtbar bleibt.
function withoutIdeContext(prompt) {
  return String(prompt ?? "").replace(/<(ide_[a-z_]+)>[\s\S]*?<\/\1>/g, "");
}
