// ========================================================================================
//  Beschreibung:
//
//  - Setup-Modul „Hooks“: npm-Script für die Hook-Tests und Prüfung der Node-Version, die
//  die Hooks unter .claude/hooks und `node --test <Ordner>` brauchen.
// ========================================================================================

export const title = "Hooks";

const MIN_NODE_MAJOR = 20;

export function run(ctx) {
  ctx.ensureScripts({ "test:hooks": "node --test .claude/hooks" });

  const major = Number(process.versions.node.split(".")[0]);
  if (major >= MIN_NODE_MAJOR) {
    ctx.ok(`Node ${process.versions.node}`);
  } else {
    ctx.hint(
      `Node ${process.versions.node} ist zu alt → mindestens Node ${MIN_NODE_MAJOR} installieren`,
    );
  }
}
