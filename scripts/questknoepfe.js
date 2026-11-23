/**
 * Die Quest-Knöpfe des Atlas führen zu FANG Premium.
 *
 * Quests leben in FANG Premium (Ninjo, 14.11.2026): Dort gibt es, was ein
 * Questsystem braucht und ein Journal nicht kann, etwa eigene Notizen der
 * Spieler und den Abgleich mit dem Beziehungsgraphen. Der Atlas zeigt nur die
 * beiden Knöpfe „Quests“ und „Neue Quest“, und nur, wenn FANG Premium sie
 * annimmt. Ohne FANG Premium gibt es hier keine Quest-Knöpfe.
 */

/** Die Quest-Schnittstelle von FANG Premium, oder `null`. */
export function fangQuests() {
  const modul = game.modules.get("fang-premium");
  const api = modul?.active ? modul.api?.quests : null;
  return typeof api?.open === "function" ? api : null;
}
