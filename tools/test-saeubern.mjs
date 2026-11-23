// node tools/test-saeubern.mjs
import assert from "node:assert/strict";
import { htmlSaeubern } from "../scripts/saeubern.js";

const faelle = [
  // Gemini: genau so in einer echten Welt gefunden
  [`<p data-path-to-node="3,0" data-index-in-node="12">Text</p>`, `<p>Text</p>`],
  // Google Docs
  [`<b id="docs-internal-guid-1a2b" style="font-weight:normal;">x</b>`, `<b style="font-weight:normal">x</b>`],
  // Word
  [`<p class="MsoNormal" style="mso-margin-top-alt:auto;color:red">y</p>`, `<p style="color:red">y</p>`],
  [`<p style="mso-bidi-font-weight:bold">z</p>`, `<p>z</p>`],
  // Was bleiben muss
  [`<section class="readaloud" data-nj-stimme="Thorgar"><p>Hallo</p></section>`,
   `<section class="readaloud" data-nj-stimme="Thorgar"><p>Hallo</p></section>`],
  [`<a class="content-link" data-uuid="JournalEntry.abc" data-type="JournalEntry">L</a>`,
   `<a class="content-link" data-uuid="JournalEntry.abc" data-type="JournalEntry">L</a>`],
  // Text, der zufällig wie ein Attribut aussieht, bleibt
  [`<p>Schreib data-path-to-node="1" in den Text</p>`, `<p>Schreib data-path-to-node="1" in den Text</p>`]
];

let n = 0;
for (const [rein, raus] of faelle) {
  assert.equal(htmlSaeubern(rein), raus, `bei: ${rein}`);
  n++;
}
assert.equal(htmlSaeubern(""), "");
console.log(`ok: ${n} Fälle`);
