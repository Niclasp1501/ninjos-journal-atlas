# Changelog

## [14.2612.1] - 2026-12-03

First public release.

- **The Atlas**: one window for your journals. Journals open in it as tabs, whichever way they
  are opened: the directory, a link, a map note or another module. Next to them: favorites as
  a bar under the search, recently opened journals, a folder tree and a full text search
  through titles and text. The side column folds away on small screens. Shift+J or the button
  in the journal directory opens it, and so does a right click on the journal tab icon.
- **Read-aloud text** in the editor: a button, Ctrl+Alt+V, or `>>` and space at the start of a
  line. The same button removes the block again. Read-aloud blocks written as
  `section.readaloud` by other modules work as they are.
- **Blocks menu**: dialogue with a speaker, handout (notices, letters), "For you" as a GM-only
  secret block, and a scene header for scene, music and people.
- **Journal bar** under every journal title: favorite, status (draft, ready, played,
  outdated), links in and out, broken links, read-aloud mode and Show.
- **Links panel**: which journals link here, and everything this journal links to, grouped by
  kind (journals, scenes, actors, items, sounds, macros, compendium entries), plus the pages
  of the same journal that link to each other. Entries open their sheet; a macro is never run
  and a sound never played from there. Every page lists the pages that link to it.
- **Reopen where you left it**: a journal remembers the page and how far you had scrolled, per
  user in this browser. Links to a page or heading, map notes with a page and Foundry's Show
  still open exactly what they point at.
- **Scene links for the GM**: a click views the scene, Ctrl and click activates it for
  everyone, Shift and click or a right click open its journal or configuration. Players keep
  Foundry's behaviour. A world setting turns it off.
- **Clean pasting**: attributes left behind by Gemini, Google Docs and Word are dropped on
  paste.
- **Show** lists players by their character, with the login small behind it. Accounts
  without a character keep their login.
- A minimized window stays minimized when it is drawn again.
- **Quests**: with FANG Premium active, the Atlas shows buttons for its quest book and for a
  new quest.
- **For add-ons**: `game.modules.get("ninjos-journal-atlas").api` with `interface` 1 and
  `open()`, and the hook `ninjosJournalAtlas.barRendered(app, bar)` for own buttons in the
  journal bar.
- English and German.

### Premium
- **Ninjo's Journal Atlas Premium** comes out alongside: a "Secret" button in the journal
  bar sends single players a page, one of its images or a read-aloud block, with a short
  note. An envelope flies in on their screen, and a letterbox keeps everything for later.
- The same dialog shows the GM what was sent and when it was delivered and read.

Available to supporters on [Patreon](https://www.patreon.com/ninjosforge).
