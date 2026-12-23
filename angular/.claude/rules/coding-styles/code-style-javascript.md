# JavaScript / Node.js Stilregeln

- **Top-Level-Funktionen:** Schreibe benannte Hilfsfunktionen immer als `function`-Deklaration (`function doSomething() {}`) auf der obersten Dateiebene, niemals als `const doSomething = () => {}`.
- **Top-Down-Struktur:** Platziere den Hauptablauf (Einstiegspunkt) oben in der Datei und die Hilfsfunktionen darunter (Hoisting nutzen).
- **Keine verschachtelten Funktionen:** Definiere keine benannten Funktionen innerhalb von `try`-, `if`- oder anderen Kontrollblöcken.
- **Arrow-Functions:** Nutze Arrow-Functions ausschließlich für kurze, anonyme Inline-Callbacks (z. B. in `.map()`, `.filter()`, `.find()`).
