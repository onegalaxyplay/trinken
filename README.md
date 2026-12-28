# Trinken und Training

Statische Website für https://trinken.samuel.tools: schätzt grob, wie sich Alkohol auf Schlaf und Training am nächsten Tag auswirken kann. Keine medizinische Beratung, kein Test der Fahrtüchtigkeit.

- `index.html`, `style.css`, `script.js`: die ganze Seite, ohne Bibliotheken und Build
- `script.js` Teil 1 (`Rechner`) enthält alle Berechnungen, Teil 2 die Oberfläche
- Gespeichert wird nur im Browser (localStorage). „Sicherung speichern“ schreibt alles in eine JSON-Datei, „Sicherung einlesen“ ergänzt daraus nur, was fehlt
- Jeder Push auf `main` veröffentlicht die Seite über GitHub Pages

Tests auf dem Mac:

    TZ=Europe/Berlin /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc script.js tests/tests.js
