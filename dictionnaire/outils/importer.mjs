#!/usr/bin/env node
// Range un lot de fiches (un fichier JSON contenant une liste) à leur place dans le dictionnaire.
// Tout le lot est vérifié d'abord : à la moindre erreur, rien n'est écrit.
//
//   node dictionnaire/outils/importer.mjs lot.json               ajoute des fiches nouvelles
//   node dictionnaire/outils/importer.mjs lot.json --remplacer   accepte de réécrire des fiches existantes
import fs from 'node:fs';
import path from 'node:path';
import { DICO, cheminDe, idDe, verifierFiche, ordonner, enJson } from './lib.mjs';

const args = process.argv.slice(2);
const remplacer = args.includes('--remplacer');
const fichier = args.find((a) => !a.startsWith('--'));
if (!fichier) {
  console.error('usage : node dictionnaire/outils/importer.mjs lot.json [--remplacer]');
  process.exit(2);
}

const lot = [].concat(JSON.parse(fs.readFileSync(fichier, 'utf8')));
const erreurs = [];
const vus = new Set();
const aEcrire = [];
for (const brut of lot) {
  const { navigation, ...f } = brut;
  f.id ??= idDe(f.lemme ?? '');
  f.meta ??= { schema: 1, source: 'ia', relu: false, cree: new Date().toISOString().slice(0, 10) };
  for (const champ of ['synonymes', 'antonymes', 'voir_aussi', 'expressions']) f[champ] = f[champ]?.map(({ ref, ...x }) => x);
  if (f.voir_aussi === undefined) delete f.voir_aussi;
  const r = verifierFiche(f);
  r.erreurs.forEach((m) => erreurs.push(`${f.id} — ${m}`));
  r.avertissements.forEach((m) => console.error(`attention : ${f.id} — ${m}`));
  if (r.erreurs.length) continue;
  const chemin = cheminDe(f.id);
  if (vus.has(f.id)) erreurs.push(`${f.id} — deux fois dans le lot (homographe ? donner l'id « ${f.id}-2 » au second)`);
  else if (!remplacer && fs.existsSync(path.join(DICO, chemin))) erreurs.push(`${f.id} — la fiche existe déjà (${chemin}) : --remplacer pour la réécrire, ou id « ${f.id}-2 » pour un homographe`);
  vus.add(f.id);
  aEcrire.push([chemin, enJson(ordonner(f))]);
}

if (erreurs.length) {
  console.error(erreurs.join('\n'));
  console.error(`\n${erreurs.length} erreur(s) : aucune fiche n'a été écrite.`);
  process.exit(1);
}
for (const [chemin, contenu] of aEcrire) {
  fs.mkdirSync(path.dirname(path.join(DICO, chemin)), { recursive: true });
  fs.writeFileSync(path.join(DICO, chemin), contenu);
  console.log(chemin);
}
console.log(`\n${aEcrire.length} fiche(s) rangée(s). Lancer ensuite : node dictionnaire/outils/construire.mjs`);
