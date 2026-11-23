/**
 * Kennung und Sprachpräfix an einer Stelle.
 *
 * Die Kennung folgt der Empfehlung im Konzept („Ninjo's Journal Atlas“). Sie
 * steckt in Einstellungen und Flags jeder Welt, in der das Modul einmal lief;
 * ein späterer Wechsel kostet eine Umzugsroutine. Deshalb vor der ersten
 * Veröffentlichung endgültig entscheiden.
 */
export const MODULE_ID = "ninjos-journal-atlas";

/** Präfix der Sprachschlüssel. Muss zu /^[A-Z0-9]+\./ passen (willkommen.js). */
export const I18N = "NJA";

/** Kurz für game.i18n.localize mit unserem Präfix. */
export const t = (schluessel, daten) => daten
  ? game.i18n.format(`${I18N}.${schluessel}`, daten)
  : game.i18n.localize(`${I18N}.${schluessel}`);
