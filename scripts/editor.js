/**
 * Was jeder ProseMirror-Editor von uns mitbekommt: Tastenkürzel,
 * Eingaberegel und das Säubern beim Einfügen.
 *
 * Eingehängt über den Haken `createProseMirrorEditor(uuid, plugins, options)`.
 * Foundry baut den Zustand des Editors erst danach aus `Object.values(plugins)`
 * (`client/applications/ux/prosemirror-editor.mjs`, Zeile 226 ff. in 14.370),
 * also reicht es, die Plugins in das Objekt zu legen.
 */

import { blockUmschalten } from "./bloecke.js";
import { htmlSaeubern } from "./saeubern.js";

/**
 * `Strg+Alt+V` schaltet Vorlesen um.
 *
 * Nicht `Strg+Umschalt+V`: Das ist in jedem Browser „Einfügen ohne Format“
 * und bleibt frei. `Mod` ist auf dem Mac die Befehlstaste.
 */
const KUERZEL = "Mod-Alt-v";

/**
 * `>>` und ein Leerzeichen am Anfang eines Absatzes beginnt einen
 * Vorleseblock. Foundrys eigene Regel für `>` (Zitat) greift dabei nicht, weil
 * sie genau ein `>` erwartet.
 */
const EINGABE = /^>>\s$/;

export function editorErweitern(uuid, plugins) {
  const pm = foundry.prosemirror;

  plugins.njaKeys = pm.keymap({
    [KUERZEL]: (state, dispatch) => blockUmschalten("readaloud")(state, dispatch)
  });

  plugins.njaRules = pm.input.inputRules({
    rules: [
      pm.input.wrappingInputRule(
        EINGABE,
        pm.defaultSchema.nodes.section,
        { classes: "readaloud" },
        // Nie an einen vorigen Abschnitt anhängen. Sonst verschwände der neue
        // Text unbemerkt im Szenenkopf oder im Block darüber.
        () => false
      )
    ]
  });

  plugins.njaPaste = new pm.state.Plugin({
    props: {
      transformPastedHTML: html => htmlSaeubern(html)
    }
  });
}
