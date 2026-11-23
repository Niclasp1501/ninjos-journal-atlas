/**
 * Die Blöcke im Editor: Vorlesen, Dialog, Schriftstück, Für dich, Szenenkopf.
 *
 * **Keine eigenen Knotentypen.** Foundrys Schema ist fest (`new Schema(...)`
 * ohne Haken davor), bewahrt aber jedes `section` samt Klassen und
 * `data-*`-Attributen von selbst (`AttributeCapture`). Ein Block ist deshalb
 * ein gewöhnliches `section` mit Klassen. Das HTML bleibt lesbar, auch wenn
 * das Modul abgeschaltet ist, und Ninjos rund 90 vorhandene
 * `section.readaloud` aus Monk's Enhanced Journal sind ohne Umbau Vorleseblöcke.
 *
 * **Umschalten statt nur Einwickeln.** Steht der Cursor schon in einem Block,
 * löst derselbe Befehl ihn wieder auf. Genau das fehlt bei MEJ: Dort wickelt
 * der Knopf nur ein, und wer sich verklickt, muss ins HTML.
 *
 * Wir benutzen nicht `menu._toggleBlock` von Foundry. Es hebt per `liftTarget`
 * aus dem *nächsten* Block heraus statt aus dem gemeinten (Foundry schreibt das
 * selbst als FIXME dazu) und hängt an einer Methode mit Unterstrich. Ein
 * eigenes Auflösen über `replaceWith` trifft genau den Block und braucht nur
 * die öffentliche ProseMirror-Schnittstelle.
 */

import { I18N, t } from "./const.js";

/**
 * Die Blöcke. Reihenfolge = Reihenfolge im Menü.
 *
 * `merkmal` ist die Klasse, an der ein Block erkannt wird. Die Spielarten des
 * Vorlesens (Dialog, Schriftstück) tragen zusätzlich `readaloud`, damit sie
 * auch ohne dieses Modul, etwa mit MEJ allein, noch als Vorlesetext aussehen.
 */
export const BLOECKE = {
  readaloud: {
    klassen: ["readaloud"],
    merkmal: "readaloud",
    symbol: "fa-solid fa-book-open-reader",
    titel: `${I18N}.Block.ReadAloud`
  },
  dialogue: {
    klassen: ["readaloud", "nj-dialog"],
    merkmal: "nj-dialog",
    symbol: "fa-solid fa-comment-dots",
    titel: `${I18N}.Block.Dialogue`,
    stimme: true
  },
  document: {
    klassen: ["readaloud", "nj-schrift"],
    merkmal: "nj-schrift",
    symbol: "fa-solid fa-scroll",
    titel: `${I18N}.Block.Document`
  },
  gmnote: {
    knoten: "secret",
    klassen: ["nj-hinweis"],
    merkmal: "nj-hinweis",
    symbol: "fa-solid fa-user-secret",
    titel: `${I18N}.Block.GmNote`
  },
  sceneheader: {
    klassen: ["nj-kopf"],
    merkmal: "nj-kopf",
    symbol: "fa-solid fa-clapperboard",
    titel: `${I18N}.Block.SceneHeader`,
    vorlage: true
  }
};

/** Die Spielarten des Vorlesens: Zwischen ihnen wird umgewandelt, nicht verschachtelt. */
const VORLESE_FAMILIE = ["readaloud", "dialogue", "document"];

/* ── Hilfen ───────────────────────────────────────────────────────── */

const klassenVon = node => String(node?.attrs?.classes ?? "").split(/\s+/).filter(Boolean);

/** Der Block, der zu dieser Beschreibung gehört, oder `undefined`. */
export function blockVon(node) {
  if (!node) return undefined;
  const klassen = klassenVon(node);
  const typ = node.type?.name;
  // Die genaueste Beschreibung zuerst: ein Dialog ist auch `readaloud`.
  for (const id of ["dialogue", "document", "gmnote", "sceneheader", "readaloud"]) {
    const def = BLOECKE[id];
    if ((def.knoten ?? "section") === typ && klassen.includes(def.merkmal)) return id;
  }
  return undefined;
}

/**
 * Den innersten umgebenden Knoten finden, der `pruefe` erfüllt.
 * @returns {{node, pos: number}|null}  `pos` ist die Position vor dem Knoten.
 */
function umgebender($pos, pruefe) {
  for (let tiefe = $pos.depth; tiefe > 0; tiefe--) {
    const node = $pos.node(tiefe);
    if (pruefe(node)) return { node, pos: $pos.before(tiefe) };
  }
  return null;
}

/** Steht die Auswahl in einem Block dieser Art (oder, bei `readaloud`, einer Spielart davon)? */
export function istAktiv(state, id) {
  const { $from } = state.selection;
  if (id === "readaloud") return !!umgebender($from, n => VORLESE_FAMILIE.includes(blockVon(n)));
  return !!umgebender($from, n => blockVon(n) === id);
}

function attrsFuer(id, alteAttrs = {}, extra = {}) {
  const def = BLOECKE[id];
  const preserve = { ...(alteAttrs._preserve ?? {}) };
  delete preserve["data-nj-stimme"];
  if (extra.stimme) preserve["data-nj-stimme"] = extra.stimme;
  // Fremde Klassen am Block (etwa aus einer älteren Gestaltung) bleiben stehen.
  const fremde = klassenVon({ attrs: alteAttrs })
    .filter(k => !["readaloud", "nj-dialog", "nj-schrift", "nj-hinweis", "nj-kopf"].includes(k));
  return { ...alteAttrs, classes: [...def.klassen, ...fremde].join(" "), _preserve: preserve };
}

/* ── Befehle (Signatur wie ProseMirror-Befehle: state, dispatch) ──── */

/**
 * Block um- oder ausschalten.
 *
 * - Steht die Auswahl schon in diesem Block: auflösen.
 * - Steht sie in einer anderen Spielart des Vorlesens: umwandeln, nicht
 *   verschachteln. Aus Vorlesen wird Schriftstück, ohne Block im Block.
 * - Sonst: einwickeln.
 *
 * @param {string} id               Schlüssel aus BLOECKE.
 * @param {object} [extra]          `{stimme}` für den Dialog.
 */
export function blockUmschalten(id, extra = {}) {
  return (state, dispatch) => {
    const def = BLOECKE[id];
    const { $from } = state.selection;
    const schema = state.schema;

    // 1. Schon drin: auflösen. Beim Vorlesen-Knopf jede Spielart.
    const passt = id === "readaloud"
      ? n => VORLESE_FAMILIE.includes(blockVon(n))
      : n => blockVon(n) === id;
    const drin = umgebender($from, passt);
    if (drin && !extra.stimme) {
      if (dispatch) {
        const { node, pos } = drin;
        dispatch(state.tr.replaceWith(pos, pos + node.nodeSize, node.content).scrollIntoView());
      }
      return true;
    }

    // 2. In einer anderen Spielart des Vorlesens: umwandeln.
    if (VORLESE_FAMILIE.includes(id)) {
      const familie = umgebender($from, n => VORLESE_FAMILIE.includes(blockVon(n)));
      if (familie) {
        if (dispatch) {
          const attrs = attrsFuer(id, familie.node.attrs, extra);
          dispatch(state.tr.setNodeMarkup(familie.pos, null, attrs).scrollIntoView());
        }
        return true;
      }
    }

    // 3. Szenenkopf: eine kleine Vorlage einsetzen statt einwickeln.
    if (def.vorlage) return szenenkopfEinsetzen(state, dispatch);

    // 4. Einwickeln.
    const typ = schema.nodes[def.knoten ?? "section"];
    if (!typ) return false;
    const attrs = attrsFuer(id, {}, extra);
    if (def.knoten === "secret") attrs.id = `secret-${foundry.utils.randomID()}`;
    return foundry.prosemirror.commands.wrapIn(typ, attrs)(state, dispatch);
  };
}

/**
 * Den Szenenkopf als Vorlage einsetzen.
 *
 * Er greift Ninjos handgeschriebene Kopfzeile auf („Szenen: … Musik: …
 * Personen …“). Die Beschriftungen sind fett, dahinter zieht man Szenen,
 * Playlist-Titel und Akteure hinein; daraus werden gewöhnliche Content-Links.
 */
function szenenkopfEinsetzen(state, dispatch) {
  const zeilen = ["Scenes", "Music", "People"]
    .map(z => `<p><strong>${foundry.utils.escapeHTML(t(`SceneHeader.${z}`))}:</strong> </p>`)
    .join("");
  const html = `<section class="nj-kopf">${zeilen}</section>`;
  const doc = foundry.prosemirror.dom.parseString(html, state.schema);
  const kopf = doc.firstChild;
  if (!kopf) return false;
  if (dispatch) dispatch(state.tr.replaceSelectionWith(kopf).scrollIntoView());
  return true;
}

/* ── Dialog: nach dem Sprecher fragen ─────────────────────────────── */

async function stimmeErfragen(vorher = "") {
  const { DialogV2 } = foundry.applications.api;
  const feld = `
    <div class="form-group">
      <label for="nja-stimme">${foundry.utils.escapeHTML(t("Dialogue.Speaker"))}</label>
      <div class="form-fields">
        <input id="nja-stimme" type="text" name="stimme" value="${foundry.utils.escapeHTML(vorher)}"
               placeholder="${foundry.utils.escapeHTML(t("Dialogue.Placeholder"))}" autofocus>
      </div>
    </div>`;
  try {
    const stimme = await DialogV2.prompt({
      window: { title: t("Dialogue.Title"), icon: BLOECKE.dialogue.symbol },
      classes: ["ninjos-journal-atlas"],
      content: feld,
      ok: {
        label: t("Dialogue.Apply"),
        icon: "fa-solid fa-check",
        callback: (event, button) => button.form.elements.stimme.value.trim()
      },
      rejectClose: false
    });
    return stimme ?? null;
  } catch {
    return null;
  }
}

/**
 * Was ein Klick im Menü auslöst. Der Dialog fragt erst nach dem Sprecher;
 * Escape oder Wegklicken bricht ab, nie entsteht ein Block ohne Namen.
 */
export async function blockAusMenue(view, id) {
  if (BLOECKE[id].stimme && !istAktiv(view.state, "dialogue")) {
    const stimme = await stimmeErfragen();
    if (!stimme) return view.focus();
    blockUmschalten(id, { stimme })(view.state, view.dispatch);
  } else {
    blockUmschalten(id)(view.state, view.dispatch);
  }
  view.focus();
}

/* ── Menü ─────────────────────────────────────────────────────────── */

/** Das Symbol mit einem Namen für Bildschirmleser (Regel 6). */
function symbolMitName(symbol, titel) {
  const name = foundry.utils.escapeHTML(game.i18n.localize(titel));
  return `<i class="${symbol} fa-fw" aria-hidden="true"></i><span class="nja-nur-vorlesbar">${name}</span>`;
}

/**
 * Der Vorlesen-Knopf in der Leiste.
 *
 * `node` und `attrs` sorgen dafür, dass Foundry den Knopf hervorhebt, wenn
 * der Cursor in einem schlichten Vorleseblock steht.
 */
export function menuePunkteErgaenzen(menu, items) {
  const scopes = menu.constructor._MENU_ITEM_SCOPES ?? {};
  const def = BLOECKE.readaloud;
  items.push({
    action: "nja-readaloud",
    title: def.titel,
    icon: symbolMitName(def.symbol, def.titel),
    scope: scopes.TEXT,
    node: menu.schema.nodes.section,
    attrs: { classes: "readaloud" },
    cmd: () => blockAusMenue(menu.view, "readaloud")
  });
}

/** Das Menü „Blöcke“ mit allen Blöcken, eine Ebene tief. */
export function menuesErgaenzen(menu, config) {
  config.njaBlocks = {
    title: `${I18N}.Menu.Blocks`,
    cssClass: "nja-bloecke",
    icon: symbolMitName("fa-solid fa-layer-group", `${I18N}.Menu.Blocks`),
    entries: Object.entries(BLOECKE).map(([id, def]) => ({
      action: `nja-${id}`,
      title: def.titel,
      cmd: () => blockAusMenue(menu.view, id)
    }))
  };
}
