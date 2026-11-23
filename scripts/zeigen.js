/**
 * Spielern etwas zeigen: eine Seite, ein ganzes Journal oder nur ein Bild.
 *
 * Gesendet wird über Foundrys eigene Wege (`Journal.show`, `Journal.showImage`),
 * also dieselben Nachrichten, die auch Foundrys „Spielern zeigen“ schickt. Neu
 * ist nur, dass es einen Klick näher liegt: ein Knopf in der Leiste, ein Knopf
 * an jedem Bild, und in beiden Fällen die Wahl, wer es sieht.
 *
 * Zeigen ändert keine Rechte. Wer eine Seite gezeigt bekommt, sieht sie in
 * diesem Moment; im Verzeichnis taucht sie dadurch nicht auf.
 */

import { MODULE_ID, t } from "./const.js";

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

/**
 * Fragen, was gezeigt wird und wem.
 * @param {object} frage
 * @param {string} frage.titel
 * @param {Array<{wert: string, text: string}>} [frage.wahl]  Auswahl, was gezeigt wird; die erste ist vorgewählt
 * @returns {Promise<{wert: string|null, users: string[]}|null>}  `users` leer heißt alle; `null` heißt abgebrochen
 */
async function fragen({ titel, wahl = [] }) {
  // Die Figur zuerst, das Konto klein dahinter; ohne Figur (Monitor) nur das Konto (Ninjo, 22.11.2026).
  const spieler = game.users.filter(u => !u.isSelf)
    .sort((a, b) => (a.character?.name || a.name).localeCompare(b.character?.name || b.name, game.i18n.lang));
  if (!spieler.length) {
    ui.notifications.warn(t("Show.NoPlayers"));
    return null;
  }
  const was = wahl.length > 1 ? `<fieldset class="nja-zeigen-was"><legend>${esc(t("Show.What"))}</legend>
    ${wahl.map((w, i) => `<label><input type="radio" name="was" value="${esc(w.wert)}"${i ? "" : " checked"}> ${esc(w.text)}</label>`).join("")}
  </fieldset>` : "";
  const inhalt = `${was}
    <fieldset class="nja-zeigen-wem"><legend>${esc(t("Show.Whom"))}</legend>
      <label><input type="checkbox" name="alle" checked> <strong>${esc(t("Show.Everyone"))}</strong></label>
      ${spieler.map(u => `<label class="${u.active ? "" : "nja-zeigen-fern"}"><input type="checkbox" name="wer" value="${u.id}">
        ${esc(u.character?.name || u.name)}${u.character ? ` <small>${esc(u.name)}</small>` : ""}${u.active ? "" : ` <small>${esc(t("Show.Offline"))}</small>`}</label>`).join("")}
    </fieldset>
    <p class="hint">${esc(t("Show.Hint"))}</p>`;
  const antwort = await foundry.applications.api.DialogV2.prompt({
    window: { title: titel, icon: "fa-solid fa-eye" },
    classes: ["ninjos-journal-atlas", "nja-zeigen"],
    content: inhalt,
    rejectClose: false,
    ok: {
      label: t("Show.Confirm"),
      icon: "fa-solid fa-eye",
      callback: (ereignis, knopf) => {
        const f = knopf.form;
        const alle = f.querySelector('[name="alle"]').checked;
        const wer = [...f.querySelectorAll('[name="wer"]:checked')].map(i => i.value);
        return { wert: f.querySelector('[name="was"]:checked')?.value ?? wahl[0]?.wert ?? null, alle, wer };
      }
    }
  });
  if (!antwort || (!antwort.alle && !antwort.wer.length)) return null;
  return { wert: antwort.wert, users: antwort.alle ? [] : antwort.wer };
}

/** Aus der Leiste: die Seite, die vorn ist, oder das ganze Journal zeigen. */
export async function journalZeigen(app) {
  const eintrag = app.document;
  const seite = eintrag?.pages?.get(app.pageId) ?? eintrag?.pages?.contents?.[0];
  if (!eintrag?.isOwner) return;
  const wahl = [];
  if (seite) wahl.push({ wert: "seite", text: t("Show.Page", { name: seite.name }) });
  wahl.push({ wert: "journal", text: t("Show.Journal", { name: eintrag.name }) });
  const antwort = await fragen({ titel: t("Show.Title"), wahl });
  if (!antwort) return;
  const dok = antwort.wert === "seite" ? seite : eintrag;
  try {
    await game.journal.constructor.show(dok, { force: true, users: antwort.users });
  } catch (fehler) {
    console.error(`${MODULE_ID} | Zeigen`, fehler);
  }
}

/**
 * An jedem Bild einer Seite ein Knopf „Bild zeigen“. Es ist ein einziger Knopf
 * je Seite, der zu dem Bild wandert, über dem die Maus steht: So bleibt der
 * Aufbau der Seite, wie er gespeichert ist.
 */
export function bildknopf(app, element) {
  if (!game.user.isGM) return;
  const el = element instanceof HTMLElement ? element : element?.[0];
  if (!el || el.querySelector("prose-mirror, .editor-content")) return;
  const inhalt = el.querySelector(".journal-page-content");
  if (!inhalt || inhalt.querySelector(":scope > .nja-bild-zeigen")) return;
  const seite = app.document;

  const k = document.createElement("button");
  k.type = "button";
  k.className = "nja-bild-zeigen";
  k.hidden = true;
  k.setAttribute("aria-label", t("Show.Image"));
  k.dataset.tooltip = t("Show.Image");
  k.innerHTML = '<i class="fa-solid fa-eye" aria-hidden="true"></i>';
  inhalt.classList.add("nja-bildflaeche");
  inhalt.append(k);

  let bild = null;
  inhalt.addEventListener("mouseover", ereignis => {
    const img = ereignis.target.closest?.("img");
    // Kleine Bilder sind Symbole im Text, keine Handouts.
    if (!img || img.closest(".nja-quest") || img.width < 80 || img.height < 80) return;
    bild = img;
    const a = img.getBoundingClientRect(), b = inhalt.getBoundingClientRect();
    k.style.top = `${a.top - b.top + 6}px`;
    k.style.left = `${a.right - b.left - 38}px`;
    k.hidden = false;
  });
  inhalt.addEventListener("mouseleave", () => { k.hidden = true; });
  k.addEventListener("click", async ereignis => {
    ereignis.preventDefault();
    ereignis.stopPropagation();
    if (!bild?.src) return;
    const quelle = bild.getAttribute("src");
    const antwort = await fragen({ titel: t("Show.ImageTitle") });
    if (!antwort) return;
    game.journal.constructor.showImage(quelle, {
      users: antwort.users, title: seite?.name ?? "", uuid: seite?.uuid ?? null, showTitle: false
    });
  });
}
