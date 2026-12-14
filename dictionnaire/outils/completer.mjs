#!/usr/bin/env node
// Ajoute ou remplace des champs dans des fiches qui existent déjà : un tableau de conjugaison, des phrases
// d'histoire, une image… Le fichier donné est une liste d'objets { "id": "…", champ: valeur, … } ; chaque champ
// donné remplace entièrement celui de la fiche. Tout est vérifié d'abord : à la moindre erreur, rien n'est écrit.
//
//   node dictionnaire/outils/completer.mjs complements.json
import fs from 'node:fs';
import path from 'node:path';
import { DICO, cheminDe, lireJson, verifierFiche, ordonner, enJson } from './lib.mjs';

const fichier = process.argv[2];
if (!fichier) {
  console.error('usage : node dictionnaire/outils/completer.mjs complements.json');
  process.exit(2);
}
const INTERDITS = ['lemme', 'navigation', 'meta'];
const erreurs = [];
const aEcrire = [];
for (const { id, ...champs } of [].concat(JSON.parse(fs.readFileSync(fichier, 'utf8')))) {
  if (!id) { erreurs.push('un complément sans « id »'); continue; }
  const chemin = path.join(DICO, cheminDe(id));
  if (!fs.existsSync(chemin)) { erreurs.push(`${id} — pas de fiche à compléter (${cheminDe(id)})`); continue; }
  const interdit = Object.keys(champs).find((k) => INTERDITS.includes(k));
  if (interdit) { erreurs.push(`${id} — « ${interdit} » ne se complète pas`); continue; }
  const fiche = ordonner({ ...lireJson(chemin), ...champs });
  const r = verifierFiche(fiche);
  r.erreurs.forEach((m) => erreurs.push(`${id} — ${m}`));
  r.avertissements.forEach((m) => console.error(`attention : ${id} — ${m}`));
  if (!r.erreurs.length) aEcrire.push([chemin, enJson(fiche), `${id} : ${Object.keys(champs).join(', ')}`]);
}
if (erreurs.length) {
  console.error(erreurs.join('\n'));
  console.error(`\n${erreurs.length} erreur(s) : rien n'a été écrit.`);
  process.exit(1);
}
for (const [chemin, contenu, quoi] of aEcrire) {
  fs.writeFileSync(chemin, contenu);
  console.log(quoi);
}
console.log(`\n${aEcrire.length} fiche(s) complétée(s). Lancer ensuite : node dictionnaire/outils/construire.mjs`);
