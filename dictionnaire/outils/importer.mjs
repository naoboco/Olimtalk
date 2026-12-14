#!/usr/bin/env node
// Range un lot (un fichier JSON contenant une liste) à sa place dans le dictionnaire. Le lot peut mêler des fiches
// de mots, des familles de racines et des règles de grammaire. Tout est vérifié d'abord : à la moindre erreur,
// rien n'est écrit.
//
//   node dictionnaire/outils/importer.mjs lot.json               ajoute
//   node dictionnaire/outils/importer.mjs lot.json --remplacer   accepte de réécrire des fiches ou des règles existantes
import fs from 'node:fs';
import path from 'node:path';
import { DICO, cheminDe, idDe, verifierFiche, verifierRacine, verifierRegle, ordonner, enJson } from './lib.mjs';

const args = process.argv.slice(2);
const remplacer = args.includes('--remplacer');
const fichier = args.find((a) => !a.startsWith('--'));
if (!fichier) {
  console.error('usage : node dictionnaire/outils/importer.mjs lot.json [--remplacer]');
  process.exit(2);
}

const sansRef = (liste) => liste?.map(({ ref, ...x }) => x);
const erreurs = [];
const vus = new Set();
const aEcrire = [];
const prevoir = (nom, chemin, contenu, ecrasable) => {
  if (vus.has(chemin)) erreurs.push(`${nom} — deux fois dans le lot`);
  else if (!ecrasable && !remplacer && fs.existsSync(path.join(DICO, chemin))) erreurs.push(`${nom} — existe déjà (${chemin}) : --remplacer pour réécrire${chemin.startsWith('mots/') ? `, ou id « ${nom}-2 » pour un homographe` : ''}`);
  vus.add(chemin);
  aEcrire.push([chemin, contenu]);
};

for (const brut of [].concat(JSON.parse(fs.readFileSync(fichier, 'utf8')))) {
  const { navigation, ...x } = brut;
  if (x.lemme !== undefined) {
    // Une fiche de mot
    x.id ??= idDe(x.lemme);
    x.meta ??= { schema: 1, source: 'ia', relu: false, cree: new Date().toISOString().slice(0, 10) };
    for (const champ of ['synonymes', 'antonymes', 'voir_aussi', 'expressions']) if (x[champ]) x[champ] = sansRef(x[champ]);
    const r = verifierFiche(x);
    r.erreurs.forEach((m) => erreurs.push(`${x.id} — ${m}`));
    r.avertissements.forEach((m) => console.error(`attention : ${x.id} — ${m}`));
    if (!r.erreurs.length) prevoir(x.id, cheminDe(x.id), enJson(ordonner(x)), false);
  } else if (x.racine !== undefined && x.mots !== undefined) {
    // Une famille de racine : elle remplace toujours la précédente, que l'outil complète de toute façon avec les fiches
    x.mots = sansRef(x.mots);
    const e = verifierRacine(x);
    e.forEach((m) => erreurs.push(`racine ${x.racine} — ${m}`));
    if (!e.length) prevoir(`racine ${x.racine}`, `racines/${x.racine}.json`, enJson(x), true);
  } else if (x.titre !== undefined && x.id !== undefined) {
    // Une règle de grammaire
    if (x.mots) x.mots = sansRef(x.mots);
    if (x.modele) delete x.modele.ref;
    const e = verifierRegle(x);
    e.forEach((m) => erreurs.push(`règle ${x.id} — ${m}`));
    if (!e.length) prevoir(`règle ${x.id}`, `grammaire/regles/${x.id}.json`, enJson(x), false);
  } else {
    erreurs.push(`élément non reconnu : ${JSON.stringify(x).slice(0, 80)}…`);
  }
}

if (erreurs.length) {
  console.error(erreurs.join('\n'));
  console.error(`\n${erreurs.length} erreur(s) : rien n'a été écrit.`);
  process.exit(1);
}
for (const [chemin, contenu] of aEcrire) {
  fs.mkdirSync(path.dirname(path.join(DICO, chemin)), { recursive: true });
  fs.writeFileSync(path.join(DICO, chemin), contenu);
  console.log(chemin);
}
console.log(`\n${aEcrire.length} fichier(s) rangé(s). Lancer ensuite : node dictionnaire/outils/construire.mjs`);
