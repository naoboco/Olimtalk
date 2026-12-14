#!/usr/bin/env node
// Les images du dictionnaire : ce qui reste à produire, et le rangement d'une image produite.
//
//   node dictionnaire/outils/images.mjs                  les prochaines images à produire, avec leur consigne
//   node dictionnaire/outils/images.mjs --n 20 --json    les mêmes, pour un programme
//   node dictionnaire/outils/images.mjs --ranger בית image.png --source "GPT Image 2, 2026-12-14"
//
// --ranger réduit l'image à 512 px en WebP quand un convertisseur est installé (cwebp ou ImageMagick), sinon la
// copie telle quelle ; il l'écrit dans images/<lettre>/<mot>.<ext> et note son chemin dans la fiche. Lancer
// ensuite construire.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DICO, cheminDe, pageDe, lireFiches, lireJson, verifierFiche, ordonner, enJson, glose } from './lib.mjs';

const args = process.argv.slice(2);
const option = (nom) => (args.includes(nom) ? args[args.indexOf(nom) + 1] : undefined);
const COTE = 512;

if (args.includes('--ranger')) {
  const id = option('--ranger');
  const source = args[args.indexOf('--ranger') + 2];
  const origine = option('--source');
  const arret = (m) => { console.error(m); process.exit(1); };
  if (!id || !source || source.startsWith('--')) arret('usage : images.mjs --ranger <mot> <fichier image> [--source "modèle, date"]');
  if (!fs.existsSync(source)) arret(`${source} : fichier introuvable`);
  const cheminFiche = path.join(DICO, cheminDe(id));
  if (!fs.existsSync(cheminFiche)) arret(`${id} : pas de fiche (${cheminDe(id)})`);
  const fiche = lireJson(cheminFiche);
  if (!fiche.image) arret(`${id} : la fiche ne prévoit pas d'image (image: null). Lui donner d'abord un « sujet ».`);

  const dossier = path.join(DICO, 'images', pageDe(id)[0]);
  fs.mkdirSync(dossier, { recursive: true });
  const webp = path.join(dossier, `${id}.webp`);
  const essais = [
    ['cwebp', ['-quiet', '-q', '82', '-resize', String(COTE), String(COTE), source, '-o', webp]],
    ['magick', [source, '-resize', `${COTE}x${COTE}`, '-quality', '82', webp]],
    ['convert', [source, '-resize', `${COTE}x${COTE}`, '-quality', '82', webp]],
  ];
  let ecrit = null;
  for (const [commande, a] of essais) {
    const r = spawnSync(commande, a, { stdio: 'ignore' });
    if (r.status === 0 && fs.existsSync(webp) && fs.statSync(webp).size > 0) { ecrit = webp; break; }
  }
  if (!ecrit) {
    const ext = path.extname(source).toLowerCase() || '.png';
    if (!['.webp', '.png', '.jpg', '.jpeg', '.gif', '.svg'].includes(ext)) arret(`${source} : format d'image non reconnu`);
    ecrit = path.join(dossier, `${id}${ext}`);
    fs.copyFileSync(source, ecrit);
    console.error('attention : aucun convertisseur trouvé (cwebp, ImageMagick) ; image copiée sans réduction.');
  }
  const relatif = path.relative(DICO, ecrit).split(path.sep).join('/');
  const complete = ordonner({ ...fiche, image: { sujet: fiche.image.sujet, fichier: relatif, ...(origine ? { source: origine } : {}) } });
  const r = verifierFiche(complete);
  if (r.erreurs.length) { fs.rmSync(ecrit); arret(r.erreurs.map((m) => `${id} — ${m}`).join('\n')); }
  fs.writeFileSync(cheminFiche, enJson(complete));
  console.log(`${relatif} (${Math.round(fs.statSync(ecrit).size / 1024)} ko) → ${cheminDe(id)}`);
  console.log('Lancer ensuite : node dictionnaire/outils/construire.mjs');
} else {
  const fichierStyle = path.join(DICO, 'images/style.json');
  const style = fs.existsSync(fichierStyle) ? JSON.parse(fs.readFileSync(fichierStyle, 'utf8')) : null;
  const fiches = lireFiches().map((x) => x.entree);
  const attendues = fiches.filter((f) => f.image && !f.image.fichier)
    .sort((a, b) => (a.frequence?.rang ?? Infinity) - (b.frequence?.rang ?? Infinity) || (a.id < b.id ? -1 : 1))
    .map((f) => ({
      id: f.id, glose: glose(f), sujet: f.image.sujet,
      consigne: style ? style.consigne.replace('{sujet}', f.image.sujet) : f.image.sujet,
      cible: `images/${pageDe(f.id)[0]}/${f.id}.webp`,
    }));
  const n = Number(option('--n') ?? 10);
  const lot = attendues.slice(0, n);
  if (args.includes('--json')) console.log(JSON.stringify(lot, null, 2));
  else {
    const faites = fiches.filter((f) => f.image?.fichier).length;
    console.log(`${faites} image(s) rangée(s), ${attendues.length} à produire, ${fiches.filter((f) => !f.image).length} fiche(s) sans image prévue.`);
    if (style) console.log(`Format ${style.format}, ${style.taille_de_production} ; modèle conseillé : ${style.modele_conseille}.`);
    console.log(`\nLes ${lot.length} prochaines, par fréquence du mot :\n`);
    for (const x of lot) console.log(`${x.id} (${x.glose})\n  ${x.consigne}\n  → ${x.cible}\n`);
  }
}
