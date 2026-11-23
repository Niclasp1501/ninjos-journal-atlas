# Ninjo's Journal Atlas

*Deutsch weiter unten.*

A better home for Foundry VTT's journals, without replacing them. Your journals stay
Foundry's own journals, and everything the module writes is plain HTML that stays readable
when the module is turned off.

## What it does

- **The Atlas**: one window for your journals. Journals open in it as tabs, whichever way
  they are opened: the directory, a link, a map note or another module. Next to them sit your
  favorites as a bar under the search, recently opened journals, a folder tree and a full
  text search through titles and text. The side column folds away on small screens.
- **Read-aloud text**: a button in the editor, `Ctrl+Alt+V`, or `>>` and space at the start of
  a line. The same button removes the block again. Read-aloud blocks other modules write as
  `section.readaloud` work as they are.
- **Blocks menu**: dialogue with a speaker, handout (notices, letters), "For you" as a GM-only
  secret block, and a scene header for scene, music and people.
- **Journal bar** under every journal title: favorite, status (draft, ready, played,
  outdated), links in and out, broken links, read-aloud mode and Show.
- **Links panel**: which journals link here, and everything a journal links to, grouped by
  kind: journals, scenes, actors, items, sounds, macros and compendium entries. Every page
  lists the pages that link to it.
- **Reopen where you left it**: a journal remembers the page and how far you had scrolled.
- **Scene links for the GM**: a click views the scene, `Ctrl` and click activates it for
  everyone, `Shift` and click or a right click open its configuration.
- **Clean pasting**: leftovers from Gemini, Google Docs and Word are dropped on paste.

Open the Atlas with `Shift+J`, the button in the journal directory, or a right click on the
journal tab icon of the sidebar.

## Screenshots

![The Atlas with tabs, favorites, recently opened journals and the folder tree](docs/images/atlas.png)
*The Atlas: journals as tabs in one window, next to favorites, recently opened journals and
the folder tree. Under the title, the journal bar with status, links and Show.*

![The Blocks menu in the editor](docs/images/blocks.png)
*The Blocks menu in the editor: read-aloud text, dialogue, handout, "For you" and scene header.*

![The links panel of a journal](docs/images/links.png)
*The links of a journal: what points here and where it points, sorted by kind.*

![Read-aloud mode](docs/images/readaloud.png)
*Read-aloud mode brings forward what you read to the table and fades the rest.*

![Full text search](docs/images/search.png)
*The full text search finds titles and text, with the match in context.*

![The Show dialog](docs/images/show.png)
*Show a page or the whole journal to everyone or to single players, listed by their character.*

## Works with

- **FANG Premium**: when it is active, the Atlas shows buttons for its quest book and for a
  new quest.
- **Ninjo's Journal Atlas Premium**: an add-on for sharing a page, an image or a read-aloud
  block secretly with single players.
- Other journal modules: read-aloud blocks stored as `section.readaloud` are shared, and with
  Monk's Enhanced Journal active the Atlas leaves its scene link handling alone.

## For module authors

`game.modules.get("ninjos-journal-atlas").api` offers `interface` (currently 1) and `open()`.
The hook `ninjosJournalAtlas.barRendered(app, bar)` fires each time the journal bar is drawn,
so add-ons can put their own buttons into it.

## Installation

In Foundry: *Add-on Modules*, *Install Module*, and paste this manifest URL:

```
https://github.com/Niclasp1501/ninjos-journal-atlas/releases/latest/download/module.json
```

Foundry VTT 14 or later.

---

## Deutsch

Ein besseres Zuhause für Foundrys Journale, ohne sie zu ersetzen. Deine Journale bleiben
Foundrys eigene Journale, und alles, was das Modul schreibt, ist gewöhnliches HTML, das auch
ohne das Modul lesbar bleibt.

- **Der Atlas**: ein Fenster für deine Journale. Sie gehen darin als Reiter auf, egal ob aus
  dem Verzeichnis, über einen Verweis, eine Kartennotiz oder ein anderes Modul. Daneben stehen
  Favoriten als Leiste unter der Suche, zuletzt geöffnete Journale, ein Ordnerbaum und eine
  Volltextsuche durch Titel und Text. Die Seitenspalte lässt sich auf kleinen Bildschirmen
  wegklappen.
- **Vorlesetext**: ein Knopf im Editor, `Strg+Alt+V` oder `>>` und Leertaste am Zeilenanfang.
  Derselbe Knopf löst den Block wieder auf. Vorleseblöcke, die andere Module als
  `section.readaloud` schreiben, funktionieren unverändert.
- **Blöcke**: Dialog mit Sprecher, Schriftstück (Aushang, Brief), „Für dich“ als Geheimblock
  für die Spielleitung und ein Szenenkopf für Szene, Musik und Personen.
- **Journalleiste** unter jedem Titel: Favorit, Status (Entwurf, Bereit, Gespielt, Veraltet),
  Verweise hin und her, Verweise ins Leere, Vorlesemodus und Zeigen.
- **Verweise**: welche Journale hierher verweisen und worauf ein Journal verweist, nach Art
  geordnet: Journale, Szenen, Akteure, Gegenstände, Sounds, Makros und Kompendiumseinträge.
- **Lesestelle**: Ein Journal geht dort wieder auf, wo du es verlassen hast.
- **Szenenverknüpfungen für die Spielleitung**: Klick zeigt die Szene, `Strg` und Klick
  aktiviert sie für alle, `Umschalt` und Klick oder Rechtsklick öffnet die Konfiguration.
- **Sauberes Einfügen**: Reste aus Gemini, Google Docs und Word fallen beim Einfügen weg.

Mit **FANG Premium** zeigt der Atlas Knöpfe für das Questbuch und für eine neue Quest. Mit
**Ninjo's Journal Atlas Premium** kommt geheimes Teilen an einzelne Spieler dazu.

## Development

```bash
node tools/validate.mjs
node tools/test-saeubern.mjs
```

`tools/deploy.ps1` copies the module to the author's own server for testing.

## Licence

Free to use, also for paid games, but not open source. See [LICENSE](LICENSE). The Ninjo logo
is not covered by any licence.

## Support / Unterstützen

The modules are free and will stay free. On
[Patreon](https://www.patreon.com/ninjosforge) you can support the work and get
premium add-ons.

Die Module sind kostenlos und bleiben es. Auf
[Patreon](https://www.patreon.com/ninjosforge) kannst du die Arbeit unterstützen
und bekommst Premium-Erweiterungen dazu.
