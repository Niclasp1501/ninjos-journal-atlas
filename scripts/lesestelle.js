/**
 * Die Lesestelle: Ein Journal geht dort wieder auf, wo man es verlassen hat.
 *
 * Foundry öffnet ein Journal immer oben auf der ersten (oder der zuletzt
 * gewählten) Seite. Ninjo musste nach jedem Schließen wieder hinscrollen und
 * wünschte sich die Stelle zurück (22.11.2026).
 *
 * Gemerkt wird je Journal die Seite und wie weit man in sie hineingescrollt war,
 * gemessen vom Anfang dieser Seite. So passt die Stelle im Einzel- wie im
 * Mehrseitenmodus, und sie verrutscht nicht, wenn davor eine Seite länger wird.
 *
 * **Wer eine Stelle ausdrücklich verlangt, hat Vorrang:** ein Verweis auf eine
 * Seite oder Überschrift, eine Kartennotiz mit Seite, Foundrys „Zeigen“ (gibt
 * immer `pageId` oder `pageIndex` mit), das Zeigen der In-Person Tools und eine
 * Geheimpost-Karte. Zurückgeholt wird nur, wenn das Journal ohne solche Angabe
 * geöffnet wird.
 *
 * Abgelegt wird im Browser, je Welt und Benutzer: Die Stelle gehört zu diesem
 * Gerät, und sie zu speichern soll nichts in der Welt ändern.
 */

import { MODULE_ID } from "./const.js";

/** Wie viele Journale höchstens gemerkt werden; das älteste fällt heraus. */
const MAX = 200;

function ablageName() {
  return `${MODULE_ID}.lesestelle:${game.world?.id}:${game.user?.id}`;
}

function alleLesen() {
  try { return JSON.parse(globalThis.localStorage?.getItem(ablageName()) ?? "{}") || {}; } catch { return {}; }
}

function lesen(uuid) {
  const s = alleLesen()[uuid];
  return s && typeof s.page === "string" ? s : null;
}

function schreiben(uuid, stelle) {
  try {
    const alle = alleLesen();
    alle[uuid] = { ...stelle, t: Date.now() };
    const schluessel = Object.keys(alle);
    if (schluessel.length > MAX) {
      schluessel.sort((a, b) => (alle[a].t ?? 0) - (alle[b].t ?? 0));
      for (const k of schluessel.slice(0, schluessel.length - MAX)) delete alle[k];
    }
    globalThis.localStorage?.setItem(ablageName(), JSON.stringify(alle));
  } catch { /* Ohne Ablage im Browser geht es eben oben auf, wie bei Foundry. */ }
}

/** Der Bereich, der die Seiten rollt. */
const rollbereich = app => app.element?.querySelector?.(".journal-entry-pages") ?? null;

/** Ob man den Bereich gerade sieht; ein Reiter im Hintergrund hat keine Höhe. */
const sichtbar = bereich => !!bereich?.isConnected && bereich.clientHeight > 0;

/** Die Seite, deren Teil gerade oben im Bild steht, und wie weit man in ihr ist. */
function stelleMessen(app) {
  const bereich = rollbereich(app);
  if (!sichtbar(bereich)) return null;
  const oben = bereich.getBoundingClientRect().top;
  const seiten = [...bereich.querySelectorAll(".journal-entry-page[data-page-id]")];
  const seite = seiten.find(s => s.getBoundingClientRect().bottom > oben + 1) ?? seiten.at(-1);
  if (!seite) return null;
  return { page: seite.dataset.pageId, offset: Math.max(0, Math.round(oben - seite.getBoundingClientRect().top)) };
}

function merken(app) {
  const uuid = app.document?.uuid;
  if (!uuid || app.document.pack) return;
  const stelle = stelleMessen(app);
  if (stelle) schreiben(uuid, stelle);
}

/** Die gemerkte Stelle einstellen. Gibt zurück, ob es ging. */
function stelleSetzen(app, stelle) {
  const bereich = rollbereich(app);
  if (!sichtbar(bereich)) return false;
  const seite = bereich.querySelector(`.journal-entry-page[data-page-id="${CSS.escape(stelle.page)}"]`);
  if (!seite) return false;
  const abstand = seite.getBoundingClientRect().top - bereich.getBoundingClientRect().top;
  bereich.scrollTop += abstand + stelle.offset;
  return true;
}

/**
 * Zurückholen, sobald das Journal im Bild ist. Bilder laden oft erst danach und
 * schieben den Text; deshalb wird kurz nachgezogen, aber nur, solange man nicht
 * selbst rollt.
 */
function zurueckholen(app, stelle) {
  let selbst = false;
  const halt = () => { selbst = true; };
  const ereignisse = ["wheel", "touchstart", "keydown", "pointerdown"];
  const el = app.element;
  for (const e of ereignisse) el?.addEventListener(e, halt, { once: true, passive: true });
  const ende = Date.now() + 2500;
  let gesetzt = 0;
  const schritt = () => {
    if (selbst || !app.rendered || Date.now() > ende) {
      for (const e of ereignisse) el?.removeEventListener(e, halt);
      return;
    }
    if (stelleSetzen(app, stelle)) gesetzt++;
    // Nach dem ersten Treffer noch einige Male nachziehen, dann aufhören.
    if (gesetzt >= 6) {
      for (const e of ereignisse) el?.removeEventListener(e, halt);
      return;
    }
    setTimeout(schritt, gesetzt ? 300 : 60);
  };
  schritt();
}

export function lesestelleEinrichten() {
  const klasse = foundry.applications.sheets.journal.JournalEntrySheet;
  const original = klasse.prototype._configureRenderOptions;
  if (original.njaLesestelle) return;

  /** Beim ersten Zeichnen ohne ausdrückliche Stelle: die gemerkte Seite vorwählen. */
  const neu = function (options) {
    try {
      const ausdruecklich = ("pageId" in options) || ("pageIndex" in options) || options.anchor;
      const eintrag = this.document;
      if (options.isFirstRender && !ausdruecklich && eintrag && !eintrag.pack) {
        const stelle = lesen(eintrag.uuid);
        const seite = stelle ? eintrag.pages.get(stelle.page) : null;
        if (seite && (game.user.isGM || seite.testUserPermission(game.user, "OBSERVER"))) {
          options.pageId = seite.id;
          this._njaLesestelle = stelle;
        }
      }
    } catch (fehler) {
      console.error(`${MODULE_ID} | Lesestelle`, fehler);
    }
    return original.call(this, options);
  };
  neu.njaLesestelle = true;
  klasse.prototype._configureRenderOptions = neu;

  Hooks.on("renderJournalEntrySheet", app => {
    const bereich = rollbereich(app);
    // Beim Rollen merken, gebündelt. Der Bereich wird bei jedem Zeichnen neu gebaut.
    if (bereich && !bereich.dataset.njaLesestelle) {
      bereich.dataset.njaLesestelle = "1";
      let zeitgeber = null;
      bereich.addEventListener("scroll", () => {
        clearTimeout(zeitgeber);
        zeitgeber = setTimeout(() => merken(app), 250);
      }, { passive: true });
    }
    const stelle = app._njaLesestelle;
    if (stelle) {
      delete app._njaLesestelle;
      // Erst nach dem Andocken an den Atlas: Das Umhängen setzt die Rollstelle zurück.
      setTimeout(() => zurueckholen(app, stelle), 0);
    }
  });

  // Vor dem Schließen die letzte Stelle festhalten, falls das Rollen noch nicht gemerkt ist.
  Hooks.on("closeJournalEntrySheet", app => merken(app));
}
