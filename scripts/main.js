/**
 * Einstieg von Ninjo's Journal Atlas.
 *
 * Prototyp, Stufen 1 bis 3 aus KONZEPT.md (ohne Sammlungen): Blöcke im Editor (Vorlesen mit Knopf,
 * Kürzel und Eingaberegel, dazu Dialog, Schriftstück, Für dich, Szenenkopf),
 * eigene Gestaltung für `section.readaloud`, Säubern beim Einfügen.
 * Verwaltung und Graph folgen in späteren Stufen.
 */

import { MODULE_ID, I18N, t } from "./const.js";
import { menuePunkteErgaenzen, menuesErgaenzen } from "./bloecke.js";
import { editorErweitern } from "./editor.js";
import { willkommenEinrichten, willkommenZeigen } from "./willkommen.js";
import { fensterPassenEinrichten } from "./fensterpassen.js";
import { datenEinrichten, statusVon, favoriten } from "./daten.js";
import { journalleisteEinrichten } from "./journalleiste.js";
import { verzeichnisKnopfEinrichten } from "./verzeichnisknopf.js";
import { andocken, uebersichtOeffnen } from "./uebersicht.js";
import { SZENENKLICK, szenenklickEinrichten } from "./szenenklick.js";
import { lesestelleEinrichten } from "./lesestelle.js";

const GESTALTUNG = "eigeneGestaltung";
const IM_ATLAS = "openInAtlas";

/** Ob Journale für diesen Benutzer als Reiter im Atlas aufgehen. Vorerst nur für die Spielleitung. */
function imAtlasOeffnen() {
  try { return game.user?.isGM && game.settings.get(MODULE_ID, IM_ATLAS) !== false; } catch { return false; }
}

/**
 * Die eigene Gestaltung für schlichte Vorleseblöcke hängt an einer Klasse am
 * `body`. Ohne sie gelten für `section.readaloud` nur fremde Regeln (etwa die
 * von Monk's Enhanced Journal); Dialog, Schriftstück und Szenenkopf sehen
 * immer gleich aus, weil nur dieses Modul sie kennt.
 */
function gestaltungAnwenden() {
  let an = true;
  try { an = game.settings.get(MODULE_ID, GESTALTUNG) !== false; } catch { /* vor dem Laden */ }
  document.body.classList.toggle("nja-gestaltung", an);
}

/**
 * Beschriftungen, die das CSS über `content:` zeigt („Vorlesen“, „Für dich“).
 * CSS kann nicht übersetzen; also legen wir die Texte der Sprache des Clients
 * als Variablen an die Wurzel.
 */
function beschriftungenSetzen() {
  const wurzel = document.documentElement.style;
  const css = s => JSON.stringify(s);
  wurzel.setProperty("--nja-text-vorlesen", css(t("Label.ReadAloud")));
  wurzel.setProperty("--nja-text-schrift", css(t("Label.Document")));
  wurzel.setProperty("--nja-text-hinweis", css(t("Label.GmNote")));
}

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, GESTALTUNG, {
    name: `${I18N}.Settings.OwnStyle.Name`,
    hint: `${I18N}.Settings.OwnStyle.Hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: gestaltungAnwenden
  });

  game.settings.register(MODULE_ID, IM_ATLAS, {
    name: `${I18N}.Settings.OpenInAtlas.Name`,
    hint: `${I18N}.Settings.OpenInAtlas.Hint`,
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, SZENENKLICK, {
    name: `${I18N}.Settings.SceneLinkClick.Name`,
    hint: `${I18N}.Settings.SceneLinkClick.Hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  // Jedes Journal, gleich auf welchem Weg es geöffnet wird (Verzeichnis, Verweis
  // im Text, Notiz auf der Karte, anderes Modul), geht als Reiter im Atlas auf.
  // Kein Patch: Foundry zeichnet sein Fenster, wir hängen es nur um.
  Hooks.on("renderJournalEntrySheet", (app, element, kontext, optionen) => {
    if (!imAtlasOeffnen()) return;
    andocken(app, { force: !!optionen?.force }).catch(fehler => console.error(`${MODULE_ID} | Reiter`, fehler));
  });

  // Rechtsklick auf das Journal-Symbol der Seitenleiste: Foundry würde das
  // Verzeichnis als loses Fenster öffnen. Der Atlas hat es schon eingebaut.
  window.addEventListener("contextmenu", ereignis => {
    if (!ereignis.target?.closest?.('#sidebar-tabs [data-tab="journal"]') || !imAtlasOeffnen()) return;
    ereignis.preventDefault();
    ereignis.stopImmediatePropagation();
    uebersichtOeffnen();
  }, true);

  willkommenEinrichten();
  fensterPassenEinrichten();

  Hooks.on("getProseMirrorMenuItems", menuePunkteErgaenzen);
  Hooks.on("getProseMirrorMenuDropDowns", menuesErgaenzen);
  Hooks.on("createProseMirrorEditor", editorErweitern);

  datenEinrichten();
  journalleisteEinrichten();
  lesestelleEinrichten();

  const uebersicht = async umschalten => {
    const m = await import("./uebersicht.js");
    return umschalten ? m.uebersichtUmschalten() : m.uebersichtOeffnen();
  };
  // Schnittstelle für Zusatzmodule. `interface` steigt, wenn sich etwas Dokumentiertes ändert.
  //   1: open(), Haken ninjosJournalAtlas.barRendered(app, leiste)
  game.modules.get(MODULE_ID).api = { interface: 1, open: () => uebersichtOeffnen() };

  // Regel 8: Shift plus Anfangsbuchstabe, und es gibt genau ein offensichtliches Fenster.
  game.keybindings.register(MODULE_ID, "overview", {
    name: `${I18N}.Overview.Open`,
    editable: [{ key: "KeyJ", modifiers: ["Shift"] }],
    onDown: () => { uebersicht(true); return true; }
  });

  verzeichnisKnopfEinrichten(MODULE_ID, () => ({
    symbol: "fa-solid fa-layer-group",
    text: `${I18N}.Overview.Short`,
    tipp: `${I18N}.Overview.Open`,
    aktion: () => uebersicht(false)
  }), "Journal");

  Hooks.on("renderJournalDirectory", verzeichnisSchmuecken);
  Hooks.on("ninjosJournalAtlas.changed", () => {
    const el = ui.journal?.element;
    if (el) verzeichnisSchmuecken(ui.journal, el);
  });
});

/**
 * Im Journalverzeichnis zeigen, was man sonst im Titel pflegen muesste:
 * ein Stern am Favoriten, ein Punkt in der Farbe des Status.
 */
function verzeichnisSchmuecken(app, element) {
  const el = element instanceof HTMLElement ? element : element?.[0];
  if (!el) return;
  const fav = new Set(favoriten());
  for (const zeile of el.querySelectorAll("li.directory-item.entry[data-entry-id]")) {
    zeile.querySelector(".nja-marke")?.remove();
    const eintrag = game.journal.get(zeile.dataset.entryId);
    if (!eintrag) continue;
    const status = game.user.isGM ? statusVon(eintrag) : "";
    const stern = fav.has(eintrag.uuid);
    if (!status && !stern) continue;
    const marke = document.createElement("span");
    marke.className = "nja-marke";
    if (stern) marke.insertAdjacentHTML("beforeend", '<i class="fa-solid fa-star nja-marke-stern" aria-hidden="true"></i>');
    if (status) {
      const punkt = document.createElement("span");
      punkt.className = `nja-punkt nja-status-${status}`;
      punkt.dataset.tooltip = t(`Status.${status}`);
      punkt.setAttribute("aria-label", t(`Status.${status}`));
      marke.append(punkt);
    }
    zeile.append(marke);
  }
}

Hooks.once("i18nInit", beschriftungenSetzen);

Hooks.once("setup", gestaltungAnwenden);
// Erst bei setup: Ein System darf bei init noch seine eigene Szenenklasse eintragen.
Hooks.once("setup", szenenklickEinrichten);

Hooks.once("ready", () => {
  gestaltungAnwenden();
  willkommenZeigen();
});
