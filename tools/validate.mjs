// Prüft das Modul vor jedem Einspielen: node tools/validate.mjs
//
// - module.json und alle Sprachdateien sind gültiges JSON
// - de und en haben genau dieselben Schlüssel, keiner ist leer
// - jeder im Code benutzte Schlüssel existiert
// - kein Gedankenstrich (— oder –) in Sprachdateien und module.json
// - alle Dateien aus module.json gibt es wirklich

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const fehler = [];
const lies = p => readFileSync(join(wurzel, p), "utf8");

let manifest;
try { manifest = JSON.parse(lies("module.json")); }
catch (e) { fehler.push(`module.json: ${e.message}`); }

const sprachen = {};
for (const { lang, path } of manifest?.languages ?? []) {
  try { sprachen[lang] = JSON.parse(lies(path)); }
  catch (e) { fehler.push(`${path}: ${e.message}`); }
}

for (const datei of [...(manifest?.esmodules ?? []), ...(manifest?.styles ?? []),
  ...(manifest?.languages ?? []).map(l => l.path), "assets/ninjo.png", "LICENSE"]) {
  if (!existsSync(join(wurzel, datei))) fehler.push(`fehlt: ${datei}`);
}

const [de, en] = [sprachen.de ?? {}, sprachen.en ?? {}];
for (const k of Object.keys(de)) if (!(k in en)) fehler.push(`en fehlt: ${k}`);
for (const k of Object.keys(en)) if (!(k in de)) fehler.push(`de fehlt: ${k}`);
for (const [lang, daten] of Object.entries(sprachen)) {
  for (const [k, v] of Object.entries(daten)) {
    if (typeof v !== "string" || !v.trim()) fehler.push(`${lang}: leer: ${k}`);
    else if (/[—–]/.test(v)) fehler.push(`${lang}: Gedankenstrich in ${k}`);
  }
}
if (/[—–]/.test(lies("module.json"))) fehler.push("module.json: Gedankenstrich");

// Schlüssel im Code: "NJA.…" vollständig, und `${I18N}.…` sowie t("…") mit Präfix.
const benutzt = new Set();
for (const datei of readdirSync(join(wurzel, "scripts")).filter(d => d.endsWith(".js"))) {
  const code = lies(`scripts/${datei}`);
  for (const m of code.matchAll(/"(NJA\.[A-Za-z0-9.]+)"/g)) benutzt.add(m[1]);
  for (const m of code.matchAll(/`\$\{I18N\}\.([A-Za-z0-9.]+)`/g)) benutzt.add(`NJA.${m[1]}`);
  for (const m of code.matchAll(/\bt\("([A-Za-z0-9.]+)"/g)) benutzt.add(`NJA.${m[1]}`);
  for (const m of code.matchAll(/\bt\(`SceneHeader\.\$\{z\}`\)/g)) {
    for (const z of ["Scenes", "Music", "People"]) benutzt.add(`NJA.SceneHeader.${z}`);
  }
}
for (const k of benutzt) if (!(k in de)) fehler.push(`im Code benutzt, aber nicht übersetzt: ${k}`);

if (fehler.length) {
  console.error(`${fehler.length} Fehler:\n  ${fehler.join("\n  ")}`);
  process.exit(1);
}
console.log(`ok: ${Object.keys(de).length} Schlüssel in de und en, ${benutzt.size} im Code benutzt.`);
