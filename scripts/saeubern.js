/**
 * Eingefügtes HTML von fremdem Ballast befreien.
 *
 * Der Anlass steht im Konzept unter 1.2: In echten Welten tragen viele Absätze
 * `data-path-to-node` und `data-index-in-node`, mitkopiert aus Gemini. Foundry
 * erlaubt jedes `data-*`-Attribut und hebt sie deshalb für immer auf. Sie
 * stören nicht beim Lesen, aber sie blähen jede Seite auf und tauchen in jeder
 * HTML-Ansicht als Rauschen auf.
 *
 * Bewusst mit regulären Ausdrücken statt mit einem DOM: Die Funktion läuft so
 * auch unter Node in `tools/test-saeubern.mjs`, ohne Browser. Sie entfernt nur
 * Attribute, deren Name eindeutig fremd ist, und fasst Text nie an.
 */

/** Attribute, die immer fallen. Alle stammen aus Gemini, Google Docs oder Word. */
const FREMDE_ATTRIBUTE = [
  "data-path-to-node",
  "data-index-in-node",
  "data-sourcepos",
  "data-start",
  "data-end"
];

const ATTRIBUT = new RegExp(
  `\\s(?:${FREMDE_ATTRIBUTE.join("|")})(?:=(?:"[^"]*"|'[^']*'|[^\\s>]+))?`,
  "gi"
);

/** `id="docs-internal-guid-…"` aus Google Docs. */
const DOCS_ID = /\sid=(?:"docs-internal-guid-[^"]*"|'docs-internal-guid-[^']*')/gi;

/** Word: `class="MsoNormal"` und Verwandte. Andere Klassen bleiben. */
const MSO_KLASSE = /\sclass=(["'])(?:\s*Mso[\w-]*\s*)+\1/gi;

/** Word: `mso-…`-Angaben in `style`. Der Rest der Angabe bleibt stehen. */
const MSO_STIL = /\sstyle=(["'])([^"']*)\1/gi;

/**
 * @param {string} html  Eingefügtes HTML.
 * @returns {string}     Dasselbe HTML ohne den Ballast.
 */
export function htmlSaeubern(html) {
  if (typeof html !== "string" || !html) return html;
  // Nur innerhalb von Start-Tags arbeiten, nie im Text dazwischen.
  return html.replace(/<[a-z][^>]*>/gi, tagSaeubern);
}

function tagSaeubern(tag) {
  return tag
    .replace(ATTRIBUT, "")
    .replace(DOCS_ID, "")
    .replace(MSO_KLASSE, "")
    .replace(MSO_STIL, (ganz, q, inhalt) => {
      const rest = inhalt
        .split(";")
        .map(s => s.trim())
        .filter(s => s && !/^mso-/i.test(s))
        .join("; ");
      return rest ? ` style=${q}${rest}${q}` : "";
    });
}
