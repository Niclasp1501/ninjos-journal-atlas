/**
 * Was das Modul sich merkt, und der Index der Verweise.
 *
 * **Klein und ohne Schattendaten** (Konzept, Grundentscheidung 3):
 * - Favoriten und „Zuletzt geöffnet“ liegen als Flags am eigenen Benutzer. Sie
 *   wandern damit von Gerät zu Gerät, und jeder hat seine eigenen.
 * - Der Status liegt als Flag am Journal. Er ersetzt „(veraltet)“ im Titel.
 * - Verweise werden nie gespeichert. Der Index liest sie aus dem Text der
 *   Seiten und wird verworfen, sobald sich eine Seite ändert.
 */

import { MODULE_ID } from "./const.js";

export const STATUS = ["draft", "ready", "played", "outdated"];
const ZULETZT_MAX = 12;

/* ── Favoriten ────────────────────────────────────────────────────── */

export function favoriten() {
  const liste = game.user.getFlag(MODULE_ID, "favorites");
  return Array.isArray(liste) ? liste : [];
}

export const istFavorit = uuid => favoriten().includes(uuid);

export async function favoritUmschalten(uuid) {
  const liste = favoriten();
  const neu = liste.includes(uuid) ? liste.filter(u => u !== uuid) : [...liste, uuid];
  await game.user.setFlag(MODULE_ID, "favorites", neu);
  Hooks.callAll("ninjosJournalAtlas.changed");
  return neu.includes(uuid);
}

/* ── Zuletzt geöffnet ─────────────────────────────────────────────── */

export function zuletzt() {
  const liste = game.user.getFlag(MODULE_ID, "recent");
  return Array.isArray(liste) ? liste : [];
}

let zuletztTakt = null;

/** Ein Journal als gerade geöffnet vormerken. Gebündelt, damit kein Schreiben je Klick entsteht. */
export function zuletztMerken(uuid) {
  const liste = zuletzt();
  if (liste[0] === uuid) return;
  const neu = [uuid, ...liste.filter(u => u !== uuid)].slice(0, ZULETZT_MAX);
  clearTimeout(zuletztTakt);
  zuletztTakt = setTimeout(async () => {
    try {
      await game.user.setFlag(MODULE_ID, "recent", neu);
      Hooks.callAll("ninjosJournalAtlas.changed");
    } catch { /* Nur Bequemlichkeit: ein Fehler hier darf kein Journal aufhalten. */ }
  }, 800);
}

/* ── Status ───────────────────────────────────────────────────────── */

export function statusVon(eintrag) {
  const wert = eintrag?.getFlag?.(MODULE_ID, "status");
  return STATUS.includes(wert) ? wert : "";
}

export async function statusSetzen(eintrag, wert) {
  if (STATUS.includes(wert)) await eintrag.setFlag(MODULE_ID, "status", wert);
  else await eintrag.unsetFlag(MODULE_ID, "status");
  Hooks.callAll("ninjosJournalAtlas.changed");
}

/* ── Index der Verweise ───────────────────────────────────────────── */

/**
 * @typedef {object} Verweisindex
 * @property {Map<string, Set<string>>} hin    Journal-Kennung -> Kennungen der Journale, auf die es verweist
 * @property {Map<string, Set<string>>} her    Journal-Kennung -> Kennungen der Journale, die hierher verweisen
 * @property {Map<string, Array<{seite: string, ziel: string}>>} tot  Journal-Kennung -> Verweise ins Leere
 * @property {Map<string, number>} sonst        Journal-Kennung -> Zahl der Verweise auf Szenen, Akteure usw.
 * @property {Map<string, Map<string, string>>} dinge  Journal-Kennung -> Kennung -> Beschriftung, für alles
 *   außer Journalen: Szenen, Akteure, Gegenstände, Sounds, Makros, Kompendiumseinträge
 * @property {Map<string, Set<string>>} innen   Journal-Kennung -> Seiten desselben Journals, auf die eine
 *   andere seiner Seiten verweist
 *
 * Ninjo, 19.11.2026: Ein Kampagnenjournal verweist fast nur auf Szenen, Sounds,
 * Makros und die eigenen Seiten. Zählte die Leiste nur andere Journale, stand
 * dort bei über hundert Verweisen „0 hierher, 0 von hier“.
 */

/** @type {Verweisindex|null} */
let index = null;

const VERWEIS = /@UUID\[([^\]#]+)(?:#[^\]]*)?\](?:\{([^}]*)\})?|data-uuid="([^"#]+)(?:#[^"]*)?"/g;

/** Aus einer Kennung, wie sie im Text steht, eine vollständige machen. */
function aufloesen(roh, eintrag) {
  let uuid = roh.trim();
  // Relative Verweise: ".abc" meint eine Seite desselben Journals.
  if (uuid.startsWith(".")) uuid = `${eintrag.uuid}.JournalEntryPage.${uuid.slice(1).replace(/^JournalEntryPage\./, "")}`;
  else if (uuid.startsWith("JournalEntryPage.")) uuid = `${eintrag.uuid}.${uuid}`;
  return uuid;
}

/** Zu welchem Journal gehört diese Kennung? `null`, wenn sie kein Weltjournal meint. */
function journalKennung(uuid) {
  const m = /^JournalEntry\.([^.]+)/.exec(uuid);
  return m ? m[1] : null;
}

function existiert(uuid) {
  // Pakete prüfen wir nicht: Das hieße, jedes Kompendium zu laden.
  if (uuid.startsWith("Compendium.")) return true;
  // Importe (etwa aus 5etools) haengen Sprungmarken mit Punkt an die Seite:
  // "JournalEntry.x.JournalEntryPage.y.-loft". Geprueft wird nur bis zur Seite.
  const seite = /^JournalEntry\.[^.]+(?:\.JournalEntryPage\.[^.]+)?/.exec(uuid);
  try { return !!fromUuidSync(seite ? seite[0] : uuid); } catch { return false; }
}

function indexBauen() {
  const hin = new Map(), her = new Map(), tot = new Map(), sonst = new Map(), dinge = new Map(), innen = new Map();
  /** Seiten-Kennung -> Kennungen der Seiten, die genau auf diese Seite verweisen */
  const seitenHer = new Map();
  for (const eintrag of game.journal) {
    const ziele = new Set();
    const tote = [];
    const fremd = new Map();
    const eigene = new Set();
    for (const seite of eintrag.pages) {
      const text = seite.text?.content;
      if (!text) continue;
      const gesehen = new Set();
      for (const treffer of text.matchAll(VERWEIS)) {
        const uuid = aufloesen(treffer[1] ?? treffer[3], eintrag);
        if (gesehen.has(uuid)) continue;
        gesehen.add(uuid);
        if (!existiert(uuid)) { tote.push({ seite: seite.name, ziel: uuid }); continue; }
        const zielSeite = /^JournalEntry\.[^.]+\.JournalEntryPage\.[^.]+/.exec(uuid)?.[0];
        if (zielSeite && zielSeite !== seite.uuid) {
          if (!seitenHer.has(zielSeite)) seitenHer.set(zielSeite, new Set());
          seitenHer.get(zielSeite).add(seite.uuid);
        }
        const j = journalKennung(uuid);
        if (j === null) { if (!fremd.has(uuid)) fremd.set(uuid, (treffer[2] ?? "").trim()); }
        else if (j !== eintrag.id) ziele.add(j);
        else if (zielSeite && zielSeite !== seite.uuid) eigene.add(zielSeite);
      }
    }
    hin.set(eintrag.id, ziele);
    if (tote.length) tot.set(eintrag.id, tote);
    sonst.set(eintrag.id, fremd.size);
    dinge.set(eintrag.id, fremd);
    innen.set(eintrag.id, eigene);
    for (const z of ziele) {
      if (!her.has(z)) her.set(z, new Set());
      her.get(z).add(eintrag.id);
    }
  }
  return { hin, her, tot, sonst, dinge, innen, seitenHer };
}

/** Der Index, bei Bedarf frisch gebaut. Bei rund 400 Seiten dauert das wenige Millisekunden. */
export function verweise() {
  index ??= indexBauen();
  return index;
}

export function indexVerwerfen() {
  index = null;
}

/**
 * Text einer Seite ohne HTML, fuer die Volltextsuche. Je Seite einmal gerechnet.
 * Verweise erscheinen mit ihrer Beschriftung, nicht mit ihrer Kennung.
 * @returns {{text: string, klein: string}}  lesbarer Text und derselbe in Kleinbuchstaben
 */
const textCache = new WeakMap();
export function reinerText(seite) {
  const roh = seite.text?.content ?? "";
  const alt = textCache.get(seite);
  if (alt && alt.roh === roh) return alt;
  // Geheime Blöcke stehen im Text, den auch Spieler geladen haben; Foundry
  // blendet sie nur beim Zeichnen aus. Die Suche darf sie nicht zutage fördern.
  const offen = seite.isOwner ? roh
    : roh.replace(/<section[^>]*class="[^"]*\bsecret\b(?![^"]*\brevealed\b)[^"]*"[^>]*>[\s\S]*?<\/section>/g, " ");
  const text = offen
    .replace(/<[^>]+>/g, " ")
    .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1")
    .replace(/@\w+\[[^\]]*\]/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ");
  const eintrag = { roh, text, klein: text.toLowerCase() };
  textCache.set(seite, eintrag);
  return eintrag;
}

export function datenEinrichten() {
  for (const haken of ["createJournalEntryPage", "updateJournalEntryPage", "deleteJournalEntryPage",
    "createJournalEntry", "deleteJournalEntry", "deleteScene", "deleteActor", "deleteItem",
    "deleteRollTable", "deletePlaylist", "deletePlaylistSound", "deleteMacro",
    // Ein Verweis ins Leere lebt wieder auf, wenn sein Ziel neu angelegt wird.
    "createScene", "createActor", "createItem", "createMacro", "createPlaylist", "createPlaylistSound"]) {
    Hooks.on(haken, () => {
      indexVerwerfen();
      Hooks.callAll("ninjosJournalAtlas.changed");
    });
  }
  Hooks.on("updateJournalEntry", () => Hooks.callAll("ninjosJournalAtlas.changed"));
}
