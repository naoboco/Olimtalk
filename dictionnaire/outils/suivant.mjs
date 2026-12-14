#!/usr/bin/env node
// La file d'attente : les mots les plus fréquents de l'hébreu parlé qui n'ont pas encore de fiche.
//
//   node dictionnaire/outils/suivant.mjs            les 50 prochains
//   node dictionnaire/outils/suivant.mjs --n 200    les 200 prochains
import fs from 'node:fs';
import path from 'node:path';
import { DICO, lireFiches } from './lib.mjs';

const i = process.argv.indexOf('--n');
const n = i > 0 ? Number(process.argv[i + 1]) : 50;
const tsv = (f) => fs.readFileSync(path.join(DICO, 'sources', f), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'));

const liste = tsv('fdosh_lemmes.tsv').slice(1);
const ecartes = new Map(tsv('fdosh-ecartes.tsv'));
const couverts = new Set(
  lireFiches().map(({ entree: f }) => f.frequence?.source === 'fdosh' && (f.frequence.lemme_source ?? f.lemme)).filter(Boolean),
);

const restants = liste.filter(([lemme]) => !couverts.has(lemme) && !ecartes.has(lemme));
for (const [lemme, rang] of restants.slice(0, n)) console.log(`${rang}\t${lemme}`);
console.error(`\n${liste.length} lemmes dans la liste : ${liste.filter(([l]) => couverts.has(l)).length} ont une fiche, ${ecartes.size} écartés, ${restants.length} à faire.`);
