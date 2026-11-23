/**
 * Ein Klick auf eine Szenenverknüpfung im Journal zeigt die Szene.
 *
 * Foundry 14 öffnet bei einem Klick auf `@UUID[Scene.…]` das Journal der Szene,
 * wenn sie eins hat, sonst ihr Konfigurationsfenster. Mitten im Spiel will die
 * Spielleitung aber hinsehen oder alle hinschicken (Ninjo, 20.11.2026):
 *
 * - **Klick:** die Szene nur selbst ansehen (`scene.view()`)
 * - **Strg und Klick** (auf dem Mac Cmd): sie für alle aktivieren (`scene.activate()`)
 * - **Umschalt und Klick** oder **Rechtsklick:** Foundrys Verhalten, also Journal oder Konfiguration
 *
 * Nur für die Spielleitung; Spieler behalten Foundrys Verhalten. Ist Monk's
 * Enhanced Journal aktiv, bleibt dessen Fassung, damit nicht zwei Patches
 * übereinanderliegen. Abschaltbar über eine Welteinstellung.
 */

import { MODULE_ID } from "./const.js";

export const SZENENKLICK = "sceneLinkClick";

function aktiv() {
  if (!game.user?.isGM) return false;
  if (game.modules.get("monks-enhanced-journal")?.active) return false;
  try { return game.settings.get(MODULE_ID, SZENENKLICK) !== false; } catch { return false; }
}

export function szenenklickEinrichten() {
  const klasse = CONFIG.Scene.documentClass;
  const original = klasse.prototype._onClickDocumentLink;
  if (typeof original !== "function" || original.njaSzenenklick) return;

  const neu = function (ereignis) {
    // Umschalt: Foundrys eigenes Verhalten, das Journal der Szene oder ihre Konfiguration.
    if (!aktiv() || ereignis?.shiftKey) return original.call(this, ereignis);
    if (ereignis?.ctrlKey || ereignis?.metaKey) return this.activate();
    return this.view();
  };
  neu.njaSzenenklick = true;
  klasse.prototype._onClickDocumentLink = neu;

  // Rechtsklick auf eine Szenenverknüpfung: das Konfigurationsfenster. Foundry
  // selbst hat dort kein Menü, der Rechtsklick ist also frei.
  window.addEventListener("contextmenu", ereignis => {
    const link = ereignis.target?.closest?.("a.content-link[data-uuid]");
    if (!link || !aktiv()) return;
    if (link.closest("prose-mirror .editor-content, .ProseMirror")) return;   // beim Schreiben nicht stören
    const uuid = link.dataset.uuid;
    if (!/^Scene\.[^.]+$/.test(uuid) && link.dataset.type !== "Scene") return;
    const szene = fromUuidSync(uuid);
    if (!(szene instanceof foundry.documents.Scene)) return;
    ereignis.preventDefault();
    ereignis.stopPropagation();
    szene.sheet?.render({ force: true });
  }, true);
}
