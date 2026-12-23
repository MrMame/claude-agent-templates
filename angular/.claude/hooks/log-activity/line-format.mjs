// Einzige Quelle des Zeilenformats von ~/.claude/logs/<Projektordner>/activity.log: geschrieben vom Hook
// log-activity.mjs; LINE liest eine Zeile wieder ein.
// Format: `<Zeit>  <Sitzung, 8 Zeichen>  [sub] <Art, auf 8 Zeichen aufgefüllt> <Detail>`

export const SESSION_LENGTH = 8;
const KIND_WIDTH = 8;

// Gruppen: 1 Zeit, 2 Sitzung, 3 „[sub] “ (optional), 4 Art, 5 Detail.
export const LINE =
  /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}) {2}(\S{8}) {2}(\[sub\] )?(\S+) *(.*)$/;

export function formatLine({ stamp, session, sub = false, kind, detail = "" }) {
  return `${stamp}  ${shortSession(session)}  ${sub ? "[sub] " : ""}${kind.padEnd(KIND_WIDTH)} ${detail}`;
}

export function shortSession(sessionId) {
  return String(sessionId ?? "")
    .slice(0, SESSION_LENGTH)
    .padEnd(SESSION_LENGTH, "-");
}
