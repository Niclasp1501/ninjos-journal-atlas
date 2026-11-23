/**
 * Das Fenster „Übersicht“: Favoriten, Zuletzt, und alle Journale mit Suche,
 * Status und Verweisen.
 *
 * Es ersetzt Foundrys Verzeichnis nicht. Es beantwortet die Fragen, die das
 * Verzeichnis nicht beantwortet: Was brauche ich ständig? Was hatte ich gerade
 * offen? Wo steht dieses Wort? Was ist veraltet? Wo zeigt ein Verweis ins Leere?
 *
 * ApplicationV2 ohne Vorlage: Das Fenster besteht aus drei Listen, und die
 * Suche soll beim Tippen nur die Listen neu füllen, nicht das Suchfeld.
 */

import { t } from "./const.js";
import {
  STATUS, favoriten, favoritUmschalten, zuletzt, statusVon, verweise, reinerText
} from "./daten.js";
import { fangQuests } from "./questknoepfe.js";

const { ApplicationV2 } = foundry.applications.api;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

let fenster = null;

/**
 * Die Bühne: Hier sitzen die Journalfenster, die im Atlas als Reiter offen
 * sind. Es sind Foundrys eigene Fenster, nur an einen anderen Platz gehängt.
 * Der Knoten lebt außerhalb des Fensters, damit ein Neuzeichnen ihn nicht leert.
 */
const buehne = document.createElement("div");
buehne.className = "nja-buehne";
/** Journal-Kennung -> sein Fenster, in der Reihenfolge der Reiter. */
const reiter = new Map();
/** "home" oder die Kennung des Journals, dessen Reiter vorn ist. */
let aktiv = "home";
/** Fenster, die jemand bewusst aus dem Atlas herausgelöst hat. */
const draussen = new WeakSet();
/** Aufgeklappte Ordner im Baum. */
const offeneOrdner = new Set();

/**
 * Was eingeklappt ist: die ganze Seitenspalte und ihre Abschnitte. Das ist
 * Bequemlichkeit je Gerät (das Tablet braucht den Platz, der Schreibtisch
 * nicht) und liegt deshalb im Browser, nicht in der Welt.
 */
const KLAPP = "ninjos-journal-atlas.collapsed";
function klappLesen() {
  try { return JSON.parse(localStorage.getItem(KLAPP)) ?? {}; } catch { return {}; }
}
function klappMerken(name, zu) {
  const stand = klappLesen();
  stand[name] = !!zu;
  try { localStorage.setItem(KLAPP, JSON.stringify(stand)); } catch { /* privates Fenster: gilt bis zum Neuladen nicht */ }
}
/** Ohne gemerkten Stand ist die Spalte auf schmalen Schirmen zu. */
function seiteZu() {
  const stand = klappLesen();
  return "seite" in stand ? stand.seite : window.innerWidth < 900;
}

class Uebersicht extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ninjos-journal-atlas-overview",
    classes: ["ninjos-journal-atlas", "nja-uebersicht"],
    tag: "section",
    window: { title: "NJA.Overview.Title", icon: "fa-solid fa-layer-group", resizable: true },
    // fensterpassen.js laesst eigene Fenster um die Haelfte wachsen: 620 wird 930.
    position: { width: 900, height: 780 }
  };

  /** Was gerade gesucht und gefiltert wird. Überlebt das Neuzeichnen. */
  #suche = "";
  #status = "alle";
  #nurTot = false;

  async _renderHTML() {
    const wurzel = document.createElement("div");
    wurzel.className = "nja-ue";
    const filter = ["alle", ...STATUS, "ohne"].map(s => {
      const text = s === "alle" ? t("Overview.FilterAll") : s === "ohne" ? t("Status.none") : t(`Status.${s}`);
      return `<option value="${s}"${s === this.#status ? " selected" : ""}>${esc(text)}</option>`;
    }).join("");
    wurzel.innerHTML = `
      <header class="nja-ue-kopf">
        <button type="button" class="nja-knopf nja-ue-spalte" aria-pressed="${!seiteZu()}"
                aria-label="${esc(t("Side.Toggle"))}" data-tooltip="${esc(t("Side.Toggle"))}">
          <i class="fa-solid fa-table-columns" aria-hidden="true"></i></button>
        <label class="nja-ue-suche">
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input type="search" value="${esc(this.#suche)}" placeholder="${esc(t("Overview.Search"))}"
                 aria-label="${esc(t("Overview.Search"))}" autocomplete="off">
        </label>
        <select class="nja-ue-filter" aria-label="${esc(t("Bar.Status"))}">${filter}</select>
        <button type="button" class="nja-knopf nja-ue-tot${this.#nurTot ? " nja-an" : ""}"
                aria-pressed="${this.#nurTot}" aria-label="${esc(t("Overview.OnlyDeadHint"))}"
                data-tooltip="${esc(t("Overview.OnlyDeadHint"))}">
          <i class="fa-solid fa-link-slash" aria-hidden="true"></i><span>${esc(t("Overview.OnlyDead"))}</span>
        </button>
        ${fangQuests() ? `<button type="button" class="nja-knopf nja-ue-quests" aria-label="${esc(t("Quest.ListHint"))}"
                data-tooltip="${esc(t("Quest.ListHint"))}">
          <i class="fa-solid fa-scroll" aria-hidden="true"></i><span>${esc(t("Quest.List"))}</span>
        </button>` : ""}
        ${game.user.isGM && typeof fangQuests()?.create === "function" ? `<button type="button" class="nja-knopf nja-ue-questneu" aria-label="${esc(t("Quest.New"))}"
                data-tooltip="${esc(t("Quest.New"))}">
          <i class="fa-solid fa-plus" aria-hidden="true"></i><span>${esc(t("Quest.NewShort"))}</span>
        </button>` : ""}
      </header>
      <nav class="nja-ue-favleiste" aria-label="${esc(t("Overview.Favorites"))}"></nav>
      <div class="nja-ue-koerper${seiteZu() ? " nja-seite-zu" : ""}">
        <aside class="nja-ue-seite">
          <details class="nja-ue-abschnitt" data-klapp="zuletzt"${klappLesen().zuletzt ? "" : " open"}>
            <summary><h3><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> ${esc(t("Overview.Recent"))}</h3></summary>
            <ul class="nja-ue-zuletzt"></ul></details>
          <details class="nja-ue-abschnitt" data-klapp="baum"${klappLesen().baum ? "" : " open"}>
            <summary><h3><i class="fa-solid fa-folder-tree" aria-hidden="true"></i> ${esc(t("Tree.Title"))}</h3></summary>
            <ul class="nja-ue-baum"></ul></details>
        </aside>
        <button type="button" class="nja-ue-griff" aria-expanded="${!seiteZu()}"
                aria-label="${esc(t("Side.Toggle"))}" data-tooltip="${esc(t("Side.Toggle"))}">
          <i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
        <div class="nja-ue-rechts">
          <nav class="nja-reiter" role="tablist" aria-label="${esc(t("Tabs.Label"))}"></nav>
          <main class="nja-ue-haupt">
            <p class="nja-ue-zahl" aria-live="polite"></p>
            <ul class="nja-ue-liste"></ul>
          </main>
        </div>
      </div>`;
    wurzel.querySelector(".nja-ue-rechts").append(buehne);
    return wurzel;
  }

  _replaceHTML(ergebnis, inhalt) {
    inhalt.replaceChildren(ergebnis);
    const feld = ergebnis.querySelector(".nja-ue-suche input");
    let takt = null;
    feld.addEventListener("input", () => {
      this.#suche = feld.value;
      // Wer sucht, will die Liste sehen, nicht das Journal, das gerade vorn ist.
      if (aktiv !== "home") { aktiv = "home"; anzeigen(); }
      clearTimeout(takt);
      takt = setTimeout(() => this.#listenFuellen(), 120);
    });
    ergebnis.querySelector(".nja-ue-filter").addEventListener("change", ereignis => {
      this.#status = ereignis.target.value;
      this.#listenFuellen();
    });
    ergebnis.querySelector(".nja-ue-tot").addEventListener("click", ereignis => {
      this.#nurTot = !this.#nurTot;
      ereignis.currentTarget.classList.toggle("nja-an", this.#nurTot);
      ereignis.currentTarget.setAttribute("aria-pressed", String(this.#nurTot));
      this.#listenFuellen();
    });
    // Quests leben in FANG Premium; die Knöpfe gibt es nur, wenn es sie annimmt.
    ergebnis.querySelector(".nja-ue-quests")?.addEventListener("click", () => fangQuests()?.open());
    ergebnis.querySelector(".nja-ue-questneu")?.addEventListener("click", () => fangQuests()?.create?.());
    ergebnis.querySelector(".nja-reiter").addEventListener("click", ereignis => {
      const raus = ereignis.target.closest("[data-reiter-raus]");
      const zu = ereignis.target.closest("[data-reiter-zu]");
      const wahl = ereignis.target.closest("[data-reiter]");
      if (raus) herausloesen(raus.dataset.reiterRaus);
      else if (zu) reiter.get(zu.dataset.reiterZu)?.close();
      else if (wahl) { aktiv = wahl.dataset.reiter; anzeigen(); }
    });
    // Ein Mittelklick schließt den Reiter, wie im Browser.
    ergebnis.querySelector(".nja-reiter").addEventListener("auxclick", ereignis => {
      const wahl = ereignis.target.closest("[data-reiter]");
      if (ereignis.button === 1 && wahl) { ereignis.preventDefault(); reiter.get(wahl.dataset.reiter)?.close(); }
    });
    // Zwei Wege zum selben Schalter: der Knopf neben der Suche und der Griff am Rand der Spalte.
    const spalteUmschalten = () => {
      const zu = ergebnis.querySelector(".nja-ue-koerper").classList.toggle("nja-seite-zu");
      ergebnis.querySelector(".nja-ue-spalte").setAttribute("aria-pressed", String(!zu));
      ergebnis.querySelector(".nja-ue-griff").setAttribute("aria-expanded", String(!zu));
      klappMerken("seite", zu);
    };
    ergebnis.querySelector(".nja-ue-spalte").addEventListener("click", spalteUmschalten);
    ergebnis.querySelector(".nja-ue-griff").addEventListener("click", spalteUmschalten);
    for (const abschnitt of ergebnis.querySelectorAll(".nja-ue-abschnitt")) {
      abschnitt.addEventListener("toggle", () => klappMerken(abschnitt.dataset.klapp, !abschnitt.open));
    }
    ergebnis.querySelector(".nja-ue-baum").addEventListener("toggle", ereignis => {
      const id = ereignis.target.dataset?.ordner;
      if (!id) return;
      if (ereignis.target.open) offeneOrdner.add(id); else offeneOrdner.delete(id);
    }, true);
    // Aus dem Baum lässt sich ein Journal ziehen wie aus Foundrys Verzeichnis.
    ergebnis.querySelector(".nja-ue-baum").addEventListener("dragstart", ereignis => {
      const uuid = ereignis.target.closest?.("[data-nja-oeffnen]")?.dataset.njaOeffnen;
      if (uuid) ereignis.dataTransfer.setData("text/plain", JSON.stringify({ type: "JournalEntry", uuid }));
    });
    ergebnis.addEventListener("click", async ereignis => {
      // Was in einem angedockten Journalfenster geklickt wird, gehört diesem Fenster.
      if (ereignis.target.closest(".nja-buehne")) return;
      const stern = ereignis.target.closest("[data-nja-stern]");
      if (stern) {
        ereignis.preventDefault();
        await favoritUmschalten(stern.dataset.njaStern);
        return;
      }
      const ziel = ereignis.target.closest("[data-nja-oeffnen]");
      if (!ziel) return;
      ereignis.preventDefault();
      const dok = await fromUuid(ziel.dataset.njaOeffnen);
      if (!dok) return;
      if (dok.documentName === "JournalEntryPage") dok.parent.sheet.render({ force: true, pageId: dok.id });
      else dok.sheet.render({ force: true });
    });
    this.#listenFuellen();
    anzeigen();
  }

  /** Mit dem Atlas schließen auch die Journale, die in ihm offen sind. */
  async close(optionen) {
    for (const app of [...reiter.values()]) {
      try { await app.close(); } catch { /* schließt schon */ }
    }
    reiter.clear();
    aktiv = "home";
    return super.close(optionen);
  }

  #baum(knoten, sichtbar) {
    const ordner = (knoten.children ?? []).map(kind => {
      const inhalt = this.#baum(kind, sichtbar);
      if (!inhalt) return "";
      const id = kind.folder?.id ?? "";
      return `<li><details class="nja-ordner" data-ordner="${esc(id)}"${offeneOrdner.has(id) ? " open" : ""}>
        <summary><i class="fa-solid fa-folder" aria-hidden="true"></i> ${esc(kind.folder?.name ?? "")}</summary>
        <ul>${inhalt}</ul></details></li>`;
    }).join("");
    const eintraege = (knoten.entries ?? []).filter(sichtbar).map(e =>
      `<li><a class="nja-baum-eintrag${reiter.has(e.uuid) ? " nja-offen" : ""}" draggable="true" data-nja-oeffnen="${e.uuid}">
        <i class="fa-solid fa-book" aria-hidden="true"></i> <span>${esc(e.name)}</span></a></li>`).join("");
    return ordner + eintraege;
  }

  /** Nur die Listen neu füllen. Das Suchfeld behält Text und Cursor. */
  listenFuellen() { this.#listenFuellen(); }

  #zeile(eintrag, { treffer = null, klein = false } = {}) {
    const idx = verweise();
    const status = statusVon(eintrag);
    const fav = favoriten().includes(eintrag.uuid);
    const tot = idx.tot.get(eintrag.id)?.length ?? 0;
    const her = idx.her.get(eintrag.id)?.size ?? 0;
    const ordner = eintrag.folder ? this.#pfad(eintrag.folder) : "";
    const sl = game.user.isGM;
    const angaben = klein ? "" : !sl ? `
      <span class="nja-ue-angaben">
        <span data-tooltip="${esc(t("Overview.Pages"))}"><i class="fa-regular fa-file-lines" aria-hidden="true"></i> ${eintrag.pages.filter(s => s.testUserPermission(game.user, "OBSERVER")).length}</span>
      </span>` : `
      <span class="nja-ue-angaben">
        ${status ? `<span class="nja-status nja-status-${status} nja-status-fest">${esc(t(`Status.${status}`))}</span>` : ""}
        ${tot ? `<span class="nja-ue-warn" data-tooltip="${esc(t("Bar.DeadHint"))}"><i class="fa-solid fa-link-slash" aria-hidden="true"></i> ${tot}</span>` : ""}
        ${her ? `<span data-tooltip="${esc(t("Links.Incoming"))}"><i class="fa-solid fa-arrow-right-to-bracket" aria-hidden="true"></i> ${her}</span>` : ""}
        <span data-tooltip="${esc(t("Overview.Pages"))}"><i class="fa-regular fa-file-lines" aria-hidden="true"></i> ${eintrag.pages.size}</span>
      </span>`;
    const seiten = treffer?.length ? `<ul class="nja-ue-treffer">${treffer.map(s =>
      `<li><a data-nja-oeffnen="${s.seite.uuid}"><i class="fa-regular fa-file-lines" aria-hidden="true"></i> ${esc(s.seite.name)}</a>
        ${s.auszug ? `<span class="nja-ue-auszug">${s.auszug}</span>` : ""}</li>`).join("")}</ul>` : "";
    return `<li class="nja-ue-eintrag">
      <div class="nja-ue-zeile">
        <button type="button" class="nja-stern${fav ? " nja-an" : ""}" data-nja-stern="${eintrag.uuid}"
                aria-pressed="${fav}" aria-label="${esc(t(fav ? "Bar.Unfavorite" : "Bar.Favorite"))}">
          <i class="${fav ? "fa-solid" : "fa-regular"} fa-star" aria-hidden="true"></i></button>
        <a class="nja-ue-name" data-nja-oeffnen="${eintrag.uuid}">
          <span>${esc(eintrag.name)}</span>
          ${ordner && !klein ? `<small>${esc(ordner)}</small>` : ""}
        </a>
        ${angaben}
      </div>${seiten}</li>`;
  }

  #pfad(ordner) {
    const teile = [];
    for (let o = ordner; o; o = o.folder) teile.unshift(o.name);
    return teile.join(" / ");
  }

  #auszug(text, i, laenge) {
    const von = Math.max(0, i - 40), bis = Math.min(text.length, i + laenge + 60);
    const vor = esc(text.slice(von, i)), mitte = esc(text.slice(i, i + laenge)), nach = esc(text.slice(i + laenge, bis));
    return `${von ? "…" : ""}${vor}<mark>${mitte}</mark>${nach}${bis < text.length ? "…" : ""}`;
  }

  #listenFuellen() {
    const el = this.element;
    if (!el) return;
    const sichtbar = e => e.testUserPermission(game.user, "OBSERVER") || e.pages.some(p => p.testUserPermission(game.user, "OBSERVER"));
    const alle = game.journal.filter(sichtbar);
    const nachId = uuid => { try { return fromUuidSync(uuid); } catch { return null; } };

    const fav = favoriten().map(nachId).filter(e => e && sichtbar(e))
      .sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
    // Die Favoriten stehen als Lesezeichenleiste unter der Suche, immer einen Klick weit.
    const leiste = el.querySelector(".nja-ue-favleiste");
    leiste.innerHTML = `<i class="fa-solid fa-star nja-fav-marke" aria-hidden="true"></i>` + (fav.length
      ? fav.map(e => `<a class="nja-fav-chip" data-nja-oeffnen="${e.uuid}" data-tooltip="${esc(e.name)}"><span>${esc(e.name)}</span></a>`).join("")
      : `<span class="nja-leer">${esc(t("Overview.NoFavorites"))}</span>`);

    const letzte = zuletzt().map(nachId).filter(e => e && sichtbar(e));
    el.querySelector(".nja-ue-zuletzt").innerHTML = letzte.length
      ? letzte.map(e => this.#zeile(e, { klein: true })).join("")
      : `<li class="nja-leer">${esc(t("Overview.NoRecent"))}</li>`;

    el.querySelector(".nja-ue-baum").innerHTML = this.#baum(game.journal.tree ?? {}, sichtbar)
      || `<li class="nja-leer">${esc(t("Overview.Nothing"))}</li>`;

    const wort = this.#suche.trim().toLowerCase();
    // Status und tote Verweise sind Werkzeug der Spielleitung.
    el.querySelector(".nja-ue-filter").hidden = !game.user.isGM;
    el.querySelector(".nja-ue-tot").hidden = !game.user.isGM;
    const idx = verweise();
    const zeilen = [];
    for (const eintrag of alle) {
      const status = statusVon(eintrag);
      if (game.user.isGM) {
        if (this.#status === "ohne" ? status : (this.#status !== "alle" && status !== this.#status)) continue;
        if (this.#nurTot && !idx.tot.has(eintrag.id)) continue;
      }
      let treffer = null;
      if (wort) {
        const imNamen = eintrag.name.toLowerCase().includes(wort);
        treffer = [];
        if (wort.length >= 2) {
          for (const seite of eintrag.pages) {
            if (!seite.testUserPermission(game.user, "OBSERVER")) continue;
            const imTitel = seite.name.toLowerCase().includes(wort);
            const { text, klein } = reinerText(seite);
            const stelle = klein.indexOf(wort);
            if (imTitel || stelle >= 0) treffer.push({ seite, auszug: stelle >= 0 ? this.#auszug(text, stelle, wort.length) : "" });
            if (treffer.length >= 5) break;
          }
        }
        if (!imNamen && !treffer.length) continue;
      }
      zeilen.push({ eintrag, treffer });
    }
    zeilen.sort((a, b) => a.eintrag.name.localeCompare(b.eintrag.name, game.i18n.lang));
    el.querySelector(".nja-ue-liste").innerHTML = zeilen.length
      ? zeilen.map(z => this.#zeile(z.eintrag, { treffer: z.treffer })).join("")
      : `<li class="nja-leer">${esc(t("Overview.Nothing"))}</li>`;
    el.querySelector(".nja-ue-zahl").textContent = t("Overview.Count", { n: zeilen.length, all: alle.length });
  }
}

/* ── Reiter: Journale im Atlas ────────────────────────────────────── */

/** Reiterleiste neu zeichnen und zeigen, was vorn ist. */
function anzeigen() {
  if (aktiv !== "home" && !reiter.has(aktiv)) aktiv = "home";
  for (const [uuid, app] of reiter) app.element?.classList.toggle("nja-vorn", uuid === aktiv);
  const el = fenster?.element;
  if (!el) return;
  el.querySelector(".nja-ue-rechts")?.classList.toggle("nja-journal-vorn", aktiv !== "home");
  const leiste = el.querySelector(".nja-reiter");
  if (!leiste) return;
  const heim = `<span class="nja-reiter-tab${aktiv === "home" ? " nja-an" : ""}">
    <button type="button" role="tab" aria-selected="${aktiv === "home"}" data-reiter="home">
      <i class="fa-solid fa-layer-group" aria-hidden="true"></i> <span>${esc(t("Overview.Short"))}</span></button></span>`;
  leiste.innerHTML = heim + [...reiter].map(([uuid, app]) => `
    <span class="nja-reiter-tab${aktiv === uuid ? " nja-an" : ""}">
      <button type="button" role="tab" aria-selected="${aktiv === uuid}" data-reiter="${uuid}" data-tooltip="${esc(app.document?.name)}">
        <i class="fa-solid fa-book" aria-hidden="true"></i> <span>${esc(app.document?.name)}</span></button>
      <button type="button" class="nja-reiter-x" data-reiter-raus="${uuid}" aria-label="${esc(t("Tabs.PopOut"))}"
              data-tooltip="${esc(t("Tabs.PopOut"))}"><i class="fa-solid fa-up-right-from-square" aria-hidden="true"></i></button>
      <button type="button" class="nja-reiter-x" data-reiter-zu="${uuid}" aria-label="${esc(t("Tabs.Close"))}"
              data-tooltip="${esc(t("Tabs.Close"))}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </span>`).join("");
  // Nur die Leiste selbst rollen. scrollIntoView würde auch das Fenster darunter verschieben.
  const vorn = leiste.querySelector(".nja-an");
  if (vorn && (vorn.offsetLeft < leiste.scrollLeft || vorn.offsetLeft + vorn.offsetWidth > leiste.scrollLeft + leiste.clientWidth)) {
    leiste.scrollLeft = Math.max(0, vorn.offsetLeft - 40);
  }
  for (const zeile of el.querySelectorAll(".nja-baum-eintrag")) {
    zeile.classList.toggle("nja-offen", reiter.has(zeile.dataset.njaOeffnen));
  }
}

/** Ein Journal aus dem Atlas lösen: Es wird wieder ein eigenes Fenster. */
function herausloesen(uuid) {
  const app = reiter.get(uuid);
  if (!app) return;
  draussen.add(app);
  reiter.delete(uuid);
  app.element.classList.remove("nja-angedockt", "nja-vorn");
  document.body.append(app.element);
  try { app.setPosition(app.position); app.bringToFront(); } catch { /* Fenster schließt gerade */ }
  anzeigen();
}

/**
 * Ein Journalfenster, das Foundry gerade gezeichnet hat, als Reiter in den
 * Atlas hängen. Es bleibt Foundrys eigenes Fenster mit allem, was dnd5e und
 * andere Module daran zeichnen; nur sein Platz ist ein anderer.
 * @param {ApplicationV2} app
 * @param {{force?: boolean}} [optionen]  `force`, wenn jemand das Journal ausdrücklich geöffnet hat
 */
export async function andocken(app, optionen = {}) {
  const dok = app.document;
  if (dok?.documentName !== "JournalEntry" || draussen.has(app) || !app.element) return;
  const neu = reiter.get(dok.uuid) !== app || app.element.parentElement !== buehne;
  if (!neu && !optionen.force) return;
  // Sofort aus dem Bild, damit das Fenster nicht erst frei schwebt und dann springt.
  app.element.classList.add("nja-angedockt");
  if (!fenster?.rendered) {
    fenster ??= new Uebersicht();
    await fenster.render({ force: true });
  }
  // Das Journal kann inzwischen wieder geschlossen worden sein.
  if (!app.element?.isConnected) return;
  if (app.element.parentElement !== buehne) buehne.append(app.element);
  reiter.set(dok.uuid, app);
  aktiv = dok.uuid;
  anzeigen();
  if (optionen.force) fenster.bringToFront();
}

Hooks.on("closeJournalEntrySheet", app => {
  draussen.delete(app);
  for (const [uuid, offen] of reiter) {
    if (offen !== app) continue;
    reiter.delete(uuid);
    if (aktiv === uuid) aktiv = [...reiter.keys()].at(-1) ?? "home";
  }
  anzeigen();
});

// Heißt ein Journal anders, heißt auch sein Reiter anders.
Hooks.on("updateJournalEntry", (eintrag, aenderung) => {
  if ("name" in aenderung && reiter.has(eintrag.uuid)) anzeigen();
});

export function uebersichtOeffnen() {
  fenster ??= new Uebersicht();
  if (fenster.rendered) fenster.bringToFront();
  else fenster.render({ force: true });
  return fenster;
}

export function uebersichtUmschalten() {
  if (fenster?.rendered) return fenster.close();
  return uebersichtOeffnen();
}

let takt = null;
Hooks.on("ninjosJournalAtlas.changed", () => {
  if (!fenster?.rendered) return;
  clearTimeout(takt);
  takt = setTimeout(() => fenster.listenFuellen(), 150);
});
