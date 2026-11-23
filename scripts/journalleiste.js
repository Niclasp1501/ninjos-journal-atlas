/**
 * Die Leiste im Journalfenster, der Vorlesemodus und „Als Text kopieren“.
 *
 * Foundrys Journalfenster bleibt, wie es ist. Wir hängen nur eine schmale
 * Leiste unter den Titel: Favorit, Status, Verweise, Vorlesemodus, Übersicht.
 * Sie wird nach jedem Zeichnen des Fensters neu eingesetzt, weil Foundry seine
 * Teile einzeln ersetzt.
 *
 * Kein Patch an Foundrys Klassen: alles läuft über die Haken
 * `renderJournalEntrySheet` und `renderJournalEntryPageSheet`.
 */

import { MODULE_ID, t } from "./const.js";
import { bildknopf } from "./zeigen.js";
import {
  STATUS, istFavorit, favoritUmschalten, zuletztMerken, statusVon, statusSetzen, verweise
} from "./daten.js";

const VORLESEBLOCK = "section.readaloud, div.rd__b-inset--readaloud";

/** Fenster, in denen der Vorlesemodus an ist, und was dort schon gelesen wurde. */
const lesemodus = new WeakMap();

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

function wurzel(app, element) {
  const el = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  return el?.closest?.(".application") ?? el;
}

/* ── Die Leiste ───────────────────────────────────────────────────── */

function knopf({ aktion, symbol, text, name, gedrueckt, klasse = "" }) {
  const druck = gedrueckt === undefined ? "" : ` aria-pressed="${gedrueckt ? "true" : "false"}"`;
  return `<button type="button" class="nja-knopf ${klasse}${gedrueckt ? " nja-an" : ""}" data-nja="${aktion}"
    aria-label="${esc(name ?? text)}" data-tooltip="${esc(name ?? text)}"${druck}>
    <i class="${symbol}" aria-hidden="true"></i>${text ? `<span>${esc(text)}</span>` : ""}</button>`;
}

function leisteHtml(app) {
  const eintrag = app.document;
  const fav = istFavorit(eintrag.uuid);
  const idx = verweise();
  const her = idx.her.get(eintrag.id)?.size ?? 0;
  // „Von hier“ zählt jedes Ziel außerhalb dieses Journals: andere Journale, Szenen,
  // Akteure, Sounds, Makros. Verweise zwischen den eigenen Seiten zählt die Liste getrennt.
  const hin = (idx.hin.get(eintrag.id)?.size ?? 0) + (idx.dinge.get(eintrag.id)?.size ?? 0);
  const tot = idx.tot.get(eintrag.id)?.length ?? 0;
  const status = statusVon(eintrag);
  const darf = eintrag.isOwner;
  const lesen = lesemodus.has(app);

  const wahl = ["", ...STATUS].map(s =>
    `<option value="${s}"${s === status ? " selected" : ""}>${esc(t(s ? `Status.${s}` : "Status.none"))}</option>`
  ).join("");
  const statusTeil = darf
    ? `<label class="nja-status nja-status-${status || "none"}">
         <span class="nja-nur-vorlesbar">${esc(t("Bar.Status"))}</span>
         <select data-nja="status" aria-label="${esc(t("Bar.Status"))}">${wahl}</select>
       </label>`
    : "";   // Der Status ist Vorbereitung der Spielleitung ("Entwurf", "Gespielt"); Spieler geht er nichts an.

  return `
    ${knopf({ aktion: "favorit", symbol: fav ? "fa-solid fa-star" : "fa-regular fa-star",
      name: t(fav ? "Bar.Unfavorite" : "Bar.Favorite"), gedrueckt: fav, klasse: "nja-stern" })}
    ${statusTeil}
    ${game.user.isGM ? knopf({ aktion: "verweise", symbol: "fa-solid fa-diagram-project",
      text: t("Bar.Links", { in: her, out: hin }), name: t("Bar.LinksHint"), gedrueckt: false }) : ""}
    ${tot && game.user.isGM ? knopf({ aktion: "verweise", symbol: "fa-solid fa-link-slash",
      text: t("Bar.Dead", { n: tot }), name: t("Bar.DeadHint"), klasse: "nja-warnung" }) : ""}
    <span class="nja-luecke"></span>
    ${darf && game.user.isGM ? knopf({ aktion: "zeigen", symbol: "fa-solid fa-eye",
      text: t("Show.Short"), name: t("Show.Hint2") }) : ""}
    ${knopf({ aktion: "lesen", symbol: "fa-solid fa-book-open-reader",
      text: t("Bar.ReadMode"), name: t("Bar.ReadModeHint"), gedrueckt: lesen })}
    ${knopf({ aktion: "uebersicht", symbol: "fa-solid fa-layer-group",
      text: t("Overview.Short"), name: t("Overview.Open") })}
  `;
}

function verweislisteHtml(app) {
  const eintrag = app.document;
  const idx = verweise();
  const namen = ids => [...(ids ?? [])]
    .map(id => game.journal.get(id)).filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
  const liste = eintraege => eintraege.length
    ? `<ul>${eintraege.map(j => `<li><a data-nja-oeffnen="${j.uuid}"><i class="fa-solid fa-book" aria-hidden="true"></i> ${esc(j.name)}</a></li>`).join("")}</ul>`
    : `<p class="nja-leer">${esc(t("Links.None"))}</p>`;
  const tote = idx.tot.get(eintrag.id) ?? [];
  const totTeil = tote.length ? `
    <div class="nja-spalte nja-spalte-tot">
      <h4><i class="fa-solid fa-link-slash" aria-hidden="true"></i> ${esc(t("Links.Dead"))}</h4>
      <ul>${tote.map(v => `<li><strong>${esc(v.seite)}</strong>: <code>${esc(v.ziel)}</code></li>`).join("")}</ul>
    </div>` : "";
  const journale = namen(idx.hin.get(eintrag.id));
  const gruppen = dingGruppen(idx.dinge.get(eintrag.id));
  const ausgehend = journale.length || gruppen.length
    ? `${journale.length ? `<h5>${esc(game.i18n.localize("DOCUMENT.JournalEntries"))}</h5>${liste(journale)}` : ""}
       ${gruppen.map(g => `<h5>${esc(g.titel)} <span class="nja-zahl">${g.eintraege.length}</span></h5>
         <ul>${g.eintraege.map(d => `<li><a data-nja-oeffnen="${esc(d.uuid)}"><i class="${esc(g.symbol)}" aria-hidden="true"></i> ${esc(d.name)}</a></li>`).join("")}</ul>`).join("")}`
    : liste([]);
  const eigene = [...(idx.innen.get(eintrag.id) ?? [])]
    .map(uuid => { try { return fromUuidSync(uuid); } catch { return null; } })
    .filter(Boolean)
    .sort((a, b) => (a.sort - b.sort) || a.name.localeCompare(b.name, game.i18n.lang));
  const innenTeil = eigene.length ? `
    <div class="nja-spalte">
      <h4><i class="fa-solid fa-arrows-turn-to-dots" aria-hidden="true"></i> ${esc(t("Links.Inside"))} <span class="nja-zahl">${eigene.length}</span></h4>
      <ul>${eigene.map(s => `<li><a data-nja-seite="${esc(s.id)}"><i class="fa-regular fa-file-lines" aria-hidden="true"></i> ${esc(s.name)}</a></li>`).join("")}</ul>
    </div>` : "";
  return `
    <div class="nja-spalte">
      <h4><i class="fa-solid fa-arrow-right-to-bracket" aria-hidden="true"></i> ${esc(t("Links.Incoming"))}</h4>
      ${liste(namen(idx.her.get(eintrag.id)))}
    </div>
    <div class="nja-spalte">
      <h4><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i> ${esc(t("Links.Outgoing"))}</h4>
      ${ausgehend}
    </div>
    ${innenTeil}
    ${totTeil}`;
}

/**
 * Verweise auf alles außer Journalen, nach Dokumentart gruppiert und beim Namen
 * genannt. Kompendiumseinträge, die nicht geladen sind, tragen die Beschriftung
 * aus dem Text, notfalls ihre Kennung.
 */
function dingGruppen(dinge) {
  const gruppen = new Map();
  for (const [uuid, beschriftung] of dinge ?? []) {
    let dok = null;
    try { dok = fromUuidSync(uuid); } catch { /* Kompendium oder unbekannt */ }
    const art = dok?.documentName ?? foundry.utils.parseUuid?.(uuid)?.type ?? uuid.split(".")[0];
    if (!gruppen.has(art)) {
      const cfg = CONFIG[art];
      const plural = cfg?.documentClass?.metadata?.labelPlural;
      gruppen.set(art, {
        titel: plural ? game.i18n.localize(plural) : art,
        symbol: cfg?.sidebarIcon ?? (art === "PlaylistSound" ? "fa-solid fa-music" : "fa-solid fa-link"),
        eintraege: []
      });
    }
    const name = dok?.name || beschriftung || uuid;
    gruppen.get(art).eintraege.push({ uuid, name: dok?.parent && art === "PlaylistSound" ? `${dok.parent.name}: ${name}` : name });
  }
  for (const g of gruppen.values()) g.eintraege.sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
  return [...gruppen.values()].sort((a, b) => a.titel.localeCompare(b.titel, game.i18n.lang));
}

function leisteEinsetzen(app, element) {
  const eintrag = app.document;
  if (!eintrag || eintrag.pack) return;             // Pakete bleiben unberührt
  const el = wurzel(app, element);
  const inhalt = el?.querySelector(".journal-entry-content");
  const kopf = inhalt?.querySelector(".journal-header");
  if (!kopf) return;

  let leiste = inhalt.querySelector(":scope > .nja-leiste");
  const offen = !!inhalt.querySelector(":scope > .nja-verweisliste:not([hidden])");
  if (!leiste) {
    leiste = document.createElement("div");
    leiste.className = "nja-leiste";
    leiste.setAttribute("role", "toolbar");
    leiste.setAttribute("aria-label", t("Bar.Label"));
    kopf.after(leiste);
    const liste = document.createElement("div");
    liste.className = "nja-verweisliste";
    liste.hidden = true;
    leiste.after(liste);
    ereignisse(app, leiste, liste);
  }
  leiste.innerHTML = leisteHtml(app);
  // Andockstelle für Zusatzmodule (Atlas Premium): Die Leiste wird bei jedem Zeichnen
  // neu gefüllt, eigene Knöpfe gehören deshalb nach diesem Haken hinein, nicht davor.
  Hooks.callAll("ninjosJournalAtlas.barRendered", app, leiste);
  const liste = inhalt.querySelector(":scope > .nja-verweisliste");
  // Die Liste nennt Journale beim Namen, auch solche, die Spieler nicht kennen sollen.
  liste.innerHTML = game.user.isGM ? verweislisteHtml(app) : "";
  liste.hidden = !offen;
  leiste.querySelector('[data-nja="verweise"]')?.setAttribute("aria-pressed", offen ? "true" : "false");

  el.classList.toggle("nja-lesemodus", lesemodus.has(app));
}

function ereignisse(app, leiste, liste) {
  leiste.addEventListener("click", async ereignis => {
    const ziel = ereignis.target.closest("[data-nja]");
    if (!ziel || ziel.tagName === "SELECT") return;
    ereignis.preventDefault();
    ereignis.stopPropagation();
    switch (ziel.dataset.nja) {
      case "favorit": await favoritUmschalten(app.document.uuid); break;
      case "verweise":
        liste.hidden = !liste.hidden;
        leiste.querySelector('[data-nja="verweise"]')?.setAttribute("aria-pressed", liste.hidden ? "false" : "true");
        break;
      case "lesen": lesemodusUmschalten(app); break;
      case "zeigen": (await import("./zeigen.js")).journalZeigen(app); break;
      case "uebersicht": (await import("./uebersicht.js")).uebersichtOeffnen(); break;
    }
  });
  // Das Journalfenster ist ein Formular, das bei jeder Änderung speichert.
  // Unser Auswahlfeld gehört nicht dazu: Die Änderung bleibt hier.
  leiste.addEventListener("change", async ereignis => {
    const feld = ereignis.target.closest('select[data-nja="status"]');
    if (!feld) return;
    ereignis.stopPropagation();
    await statusSetzen(app.document, feld.value);
  });
  liste.addEventListener("click", async ereignis => {
    // Eine Seite desselben Journals: im selben Fenster dorthin blättern.
    const seite = ereignis.target.closest("[data-nja-seite]");
    if (seite) {
      ereignis.preventDefault();
      app.goToPage?.(seite.dataset.njaSeite);
      return;
    }
    const ziel = ereignis.target.closest("[data-nja-oeffnen]");
    if (!ziel) return;
    ereignis.preventDefault();
    // Bewusst das Blatt öffnen und nicht Foundrys Verweisklick nachahmen: Der führt
    // ein Makro aus und spielt einen Sound ab. Die Liste ist zum Nachsehen da.
    (await fromUuid(ziel.dataset.njaOeffnen))?.sheet?.render({ force: true });
  });
}

/* ── Vorlesemodus ─────────────────────────────────────────────────── */

function bloecke(app) {
  return [...(app.element?.querySelectorAll(`.journal-entry-pages :is(${VORLESEBLOCK})`) ?? [])];
}

function zuBlock(app, schritt) {
  const alle = bloecke(app);
  if (!alle.length) return;
  const zustand = lesemodus.get(app);
  let i = alle.findIndex(b => b.classList.contains("nja-aktuell"));
  i = i < 0 ? (schritt > 0 ? 0 : alle.length - 1) : Math.min(alle.length - 1, Math.max(0, i + schritt));
  alle.forEach(b => b.classList.remove("nja-aktuell"));
  alle[i].classList.add("nja-aktuell");
  alle[i].scrollIntoView({ block: "center", behavior: "smooth" });
  if (zustand) zustand.aktuell = i;
}

function lesemodusUmschalten(app) {
  const el = app.element;
  if (lesemodus.has(app)) {
    const zustand = lesemodus.get(app);
    el.removeEventListener("keydown", zustand.taste, true);
    el.removeEventListener("click", zustand.klick, true);
    lesemodus.delete(app);
    bloecke(app).forEach(b => b.classList.remove("nja-aktuell", "nja-gelesen"));
  } else {
    const zustand = { aktuell: -1 };
    zustand.taste = ereignis => {
      if (ereignis.target.closest("input, textarea, select, [contenteditable=true]")) return;
      const vor = ["ArrowDown", "ArrowRight", "PageDown", " "].includes(ereignis.key);
      const zurueck = ["ArrowUp", "ArrowLeft", "PageUp"].includes(ereignis.key);
      if (!vor && !zurueck) return;
      ereignis.preventDefault();
      ereignis.stopPropagation();
      zuBlock(app, vor ? 1 : -1);
    };
    // Ein Tipp auf einen Block hakt ihn ab: „das habe ich schon vorgelesen“.
    zustand.klick = ereignis => {
      if (ereignis.target.closest("a, button")) return;
      const block = ereignis.target.closest(VORLESEBLOCK);
      if (!block || !block.closest(".journal-entry-pages")) return;
      block.classList.toggle("nja-gelesen");
      bloecke(app).forEach(b => b.classList.remove("nja-aktuell"));
      block.classList.add("nja-aktuell");
    };
    el.addEventListener("keydown", zustand.taste, true);
    el.addEventListener("click", zustand.klick, true);
    lesemodus.set(app, zustand);
    const seiten = el.querySelector(".journal-entry-pages");
    if (seiten) { seiten.tabIndex = -1; seiten.focus({ preventScroll: true }); }
  }
  leisteEinsetzen(app, el);
}

/* ── Als Text kopieren ────────────────────────────────────────────── */

function kopierknoepfe(app, element) {
  const el = element instanceof HTMLElement ? element : element?.[0];
  if (!el || el.querySelector("prose-mirror, .editor-content")) return;   // nur beim Lesen
  for (const block of el.querySelectorAll(VORLESEBLOCK)) {
    if (block.querySelector(":scope > .nja-kopieren")) continue;
    const k = document.createElement("button");
    k.type = "button";
    k.className = "nja-kopieren";
    k.setAttribute("aria-label", t("Copy.Label"));
    k.dataset.tooltip = t("Copy.Label");
    k.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i>';
    k.addEventListener("click", async ereignis => {
      ereignis.preventDefault();
      ereignis.stopPropagation();
      const kopie = block.cloneNode(true);
      kopie.querySelectorAll(".nja-kopieren").forEach(x => x.remove());
      const stimme = block.dataset.njStimme ? `${block.dataset.njStimme}: ` : "";
      const text = stimme + [...kopie.querySelectorAll("p, li, h1, h2, h3, h4")]
        .map(p => p.textContent.trim()).filter(Boolean).join("\n\n") || kopie.textContent.trim();
      try {
        await game.clipboard.copyPlainText(text);
        // Die Rückmeldung steht am Knopf selbst, nicht in einem Toast (Regel 5).
        k.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
        setTimeout(() => { k.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i>'; }, 1500);
      } catch { /* Ohne Zwischenablage bleibt der Knopf, wie er ist. */ }
    });
    block.append(k);
  }
}

/* ── Rückverweise am Seitenende ───────────────────────────────────── */

/**
 * Unter jeder Seite: welche anderen Seiten genau hierher verweisen.
 * Nur in der Leseansicht und nur im Bild, nie im gespeicherten Text.
 */
function rueckverweise(app, element) {
  const el = element instanceof HTMLElement ? element : element?.[0];
  const seite = app.document;
  if (!el || !seite || seite.pack || el.querySelector("prose-mirror, .editor-content")) return;
  el.querySelector(":scope .nja-rueckverweise")?.remove();
  const inhalt = el.querySelector(".journal-page-content");
  if (!inhalt) return;
  const quellen = [...(verweise().seitenHer.get(seite.uuid) ?? [])]
    .map(uuid => { try { return fromUuidSync(uuid); } catch { return null; } })
    .filter(q => q && q.testUserPermission(game.user, "OBSERVER"))
    .sort((a, b) => `${a.parent.name} ${a.name}`.localeCompare(`${b.parent.name} ${b.name}`, game.i18n.lang));
  if (!quellen.length) return;
  const fuss = document.createElement("footer");
  fuss.className = "nja-rueckverweise";
  fuss.innerHTML = `<span class="nja-rv-titel"><i class="fa-solid fa-arrow-right-to-bracket" aria-hidden="true"></i> ${esc(t("Links.Incoming"))}:</span> `
    + quellen.map(q => {
      const fremd = q.parent.id !== seite.parent.id;
      const name = fremd ? `${q.parent.name}: ${q.name}` : q.name;
      return `<a class="nja-rv" data-nja-seite="${q.uuid}">${esc(name)}</a>`;
    }).join("");
  fuss.addEventListener("click", ereignis => {
    const ziel = ereignis.target.closest("[data-nja-seite]");
    if (!ziel) return;
    ereignis.preventDefault();
    const q = fromUuidSync(ziel.dataset.njaSeite);
    q?.parent?.sheet?.render({ force: true, pageId: q.id });
  });
  inhalt.after(fuss);
}

/* ── Einhängen ────────────────────────────────────────────────────── */

export function journalleisteEinrichten() {
  Hooks.on("renderJournalEntrySheet", (app, element) => {
    try {
      leisteEinsetzen(app, element);
      if (app.document && !app.document.pack) zuletztMerken(app.document.uuid);
    } catch (fehler) {
      console.error(`${MODULE_ID} | Leiste`, fehler);
    }
  });

  Hooks.on("renderJournalEntryPageSheet", (app, element) => {
    try { kopierknoepfe(app, element); } catch (fehler) { console.error(`${MODULE_ID} | Kopieren`, fehler); }
    try { rueckverweise(app, element); } catch (fehler) { console.error(`${MODULE_ID} | Rückverweise`, fehler); }
    try { bildknopf(app, element); } catch (fehler) { console.error(`${MODULE_ID} | Bild zeigen`, fehler); }
  });

  // Ändert sich etwas (Favorit, Status, eine Seite), ziehen offene Fenster nach.
  let takt = null;
  Hooks.on("ninjosJournalAtlas.changed", () => {
    clearTimeout(takt);
    takt = setTimeout(() => {
      for (const app of foundry.applications.instances.values()) {
        if (app.element?.querySelector?.(".nja-leiste")) {
          try { leisteEinsetzen(app, app.element); } catch { /* Fenster schließt gerade */ }
        }
      }
    }, 80);
  });
}
