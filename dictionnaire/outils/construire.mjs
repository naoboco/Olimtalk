#!/usr/bin/env node
// Relit toutes les fiches, les relie entre elles et réécrit tout ce qui se déduit d'elles :
// le bloc « navigation » de chaque fiche, les index, les fichiers de racines et les pages lisibles.
//
//   node dictionnaire/outils/construire.mjs              construit
//   node dictionnaire/outils/construire.mjs --verifier   ne touche à rien, échoue si quelque chose est faux ou périmé
import fs from 'node:fs';
import path from 'node:path';
import {
  DICO, ALPHABET, NOMS_LETTRES, LANGUES, lireFiches, verifierFiche, ordonner, comparer, cleTri, cheminDe, pageDe, idDe,
  enJson, glose, sansNikud, lettres,
} from './lib.mjs';

const VERIFIER = process.argv.includes('--verifier');
const erreurs = [];
const avertissements = [];
const parId = new Map();

for (const { chemin, entree } of lireFiches()) {
  const r = verifierFiche(entree);
  r.erreurs.forEach((m) => erreurs.push(`${chemin} — ${m}`));
  r.avertissements.forEach((m) => avertissements.push(`${chemin} — ${m}`));
  if (r.erreurs.length) continue;
  if (cheminDe(entree.id) !== chemin) erreurs.push(`${chemin} — cette fiche devrait être dans ${cheminDe(entree.id)}`);
  parId.set(entree.id, entree);
}

if (erreurs.length) {
  console.error(erreurs.join('\n'));
  console.error(`\n${erreurs.length} erreur(s) : rien n'a été écrit.`);
  process.exit(1);
}

const fiches = [...parId.values()].sort(comparer);
const versFiche = (f) => ({ mot: f.lemme, id: f.id, nature: f.nature, ref: cheminDe(f.id) });
const cheminPage = (id) => path.posix.dirname(cheminDe(id));

// ── Liens : chaque renvoi reçoit le chemin de la fiche visée, ou null tant qu'elle n'existe pas ──
const manquants = new Map();
const parRacine = new Map();
const parLemme = new Map();
for (const f of fiches) {
  if (f.racine) parRacine.set(f.racine, [...(parRacine.get(f.racine) ?? []), f]);
  parLemme.set(f.lemme, [...(parLemme.get(f.lemme) ?? []), f]);
}
fiches.forEach((f, i) => {
  for (const champ of ['synonymes', 'antonymes', 'voir_aussi']) {
    if (!f[champ]) continue;
    f[champ] = f[champ].map(({ mot, id, note }) => {
      const cible = id ?? idDe(mot);
      if (!parId.has(cible)) manquants.set(mot, [...(manquants.get(mot) ?? []), f.id]);
      return { mot, ...(id && { id }), ...(note && { note }), ref: parId.has(cible) ? cheminDe(cible) : null };
    });
  }
  f.expressions = f.expressions.map(({ ref, ...x }) => {
    const cible = x.id ?? idDe(x.he);
    return parId.has(cible) && cible !== f.id ? { ...x, ref: cheminDe(cible) } : x;
  });
  const lien = (x) => (x ? { mot: x.lemme, id: x.id, ref: cheminDe(x.id) } : null);
  f.navigation = {
    chemin: cheminDe(f.id),
    page: `${cheminPage(f.id)}/index.json`,
    precedent: lien(fiches[i - 1]),
    suivant: lien(fiches[i + 1]),
    racine: f.racine ? `racines/${f.racine}.json` : null,
    famille: f.racine ? parRacine.get(f.racine).filter((x) => x !== f).map(versFiche) : [],
    homographes: parLemme.get(f.lemme).filter((x) => x !== f).map(versFiche),
  };
});

// ── Tout ce qui sera écrit : chemin relatif → contenu ──
const sorties = new Map();
for (const f of fiches) sorties.set(cheminDe(f.id), enJson(ordonner(f)));

const resume = (f) => ({ id: f.id, lemme: f.lemme, nikud: f.nikud, nature: f.nature, glose: glose(f), ref: cheminDe(f.id) });
const grouper = (liste, cle) => {
  const m = new Map();
  for (const x of liste) for (const k of [].concat(cle(x))) m.set(k, [...(m.get(k) ?? []), x]);
  return m;
};
const trierCles = (m, cmp) => Object.fromEntries([...m.entries()].sort(([a], [b]) => cmp(a, b)));
const ordreHe = (a, b) => (cleTri(a) < cleTri(b) ? -1 : cleTri(a) > cleTri(b) ? 1 : a < b ? -1 : a > b ? 1 : 0);
const ordreSimple = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Lettres et pages
const parPage = grouper(fiches, (f) => pageDe(f.id));
const pages = [...parPage.keys()].sort(ordreHe);
const lettresPresentes = ALPHABET.filter((l) => pages.some((p) => p[0] === l));
for (const page of pages) {
  const liste = parPage.get(page);
  const dossier = `mots/${page[0]}/${page}`;
  sorties.set(`${dossier}/index.json`, enJson({
    page, lettre: `mots/${page[0]}/index.json`, lisible: `${dossier}/page.md`, fiches: liste.map(resume),
  }));
  sorties.set(`${dossier}/page.md`, pageLisible(page, liste));
}
for (const l of lettresPresentes) {
  const siennes = pages.filter((p) => p[0] === l);
  sorties.set(`mots/${l}/index.json`, enJson({
    lettre: l,
    nom: NOMS_LETTRES[l],
    fiches: siennes.reduce((n, p) => n + parPage.get(p).length, 0),
    pages: siennes.map((p) => ({
      page: p, fiches: parPage.get(p).length, premier: parPage.get(p)[0].lemme, dernier: parPage.get(p).at(-1).lemme,
      ref: `mots/${l}/${p}/index.json`,
    })),
  }));
}

// Racines
for (const [racine, liste] of parRacine) {
  sorties.set(`racines/${racine}.json`, enJson({
    racine,
    mots: liste.map((f) => ({ ...resume(f), ...(f.grammaire?.binyan && { binyan: f.grammaire.binyan }) })),
  }));
}
sorties.set('racines/index.json', enJson({
  total: parRacine.size,
  racines: [...parRacine.keys()].sort(ordreHe).map((r) => ({ racine: r, mots: parRacine.get(r).length, ref: `racines/${r}.json` })),
}));

// Formes : de n'importe quelle forme rencontrée vers la fiche
const formes = new Map();
const noter = (forme, id, type) => {
  const l = lettres(forme)[0];
  if (!l) return;
  if (!formes.has(l)) formes.set(l, new Map());
  const liste = formes.get(l).get(forme) ?? [];
  if (!liste.some((x) => x.id === id && x.type === type)) liste.push({ id, type });
  formes.get(l).set(forme, liste);
};
for (const f of fiches) {
  noter(f.lemme, f.id, 'lemme');
  if (f.nikud && sansNikud(f.nikud) !== f.lemme) noter(sansNikud(f.nikud).replace(/־/g, ''), f.id, 'orthographe_grammaticale');
  for (const x of f.formes ?? []) {
    noter(x.he, f.id, x.type);
    if (x.nikud && sansNikud(x.nikud) !== x.he) noter(sansNikud(x.nikud), f.id, x.type);
  }
}
for (const [l, m] of formes) sorties.set(`index/formes/${l}.json`, enJson(trierCles(m, ordreHe)));

// Traductions : d'un mot français, anglais, espagnol, russe ou arabe vers les fiches
const cleTrad = (m, langue) => {
  const k = m.toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').trim();
  return langue === 'en' ? k.replace(/^to /, '') : k;
};
const casier = (k) => {
  const c = k.normalize('NFD').replace(/[̀-ًͯ-ٕ]/g, '')[0] ?? '_';
  return /[a-zа-яء-ي]/.test(c) ? c : '_';
};
for (const langue of LANGUES) {
  const casiers = new Map();
  for (const f of fiches) {
    f.sens.forEach((s, i) => {
      for (const m of s.traductions[langue]) {
        const k = cleTrad(m, langue);
        if (!k) continue; // « (ne se traduit pas) » : rien à indexer
        const c = casier(k);
        if (!casiers.has(c)) casiers.set(c, new Map());
        const liste = casiers.get(c).get(k) ?? [];
        liste.push({ id: f.id, sens: i + 1 });
        casiers.get(c).set(k, liste);
      }
    });
  }
  for (const [c, m] of casiers) sorties.set(`index/traductions/${langue}/${c}.json`, enJson(trierCles(m, (a, b) => a.localeCompare(b, langue) || ordreSimple(a, b))));
}

// Index transversaux
const ids = (m, cmp = ordreSimple) => trierCles(new Map([...m].map(([k, v]) => [k, v.map((f) => f.id)])), cmp);
sorties.set('index/natures.json', enJson(ids(grouper(fiches, (f) => f.nature))));
sorties.set('index/themes.json', enJson(ids(grouper(fiches, (f) => f.themes))));
sorties.set('index/niveaux.json', enJson(ids(grouper(fiches, (f) => String(f.niveau)))));
sorties.set('index/frequence.json', enJson(
  fiches.filter((f) => f.frequence).sort((a, b) => a.frequence.rang - b.frequence.rang || comparer(a, b))
    .map((f) => ({ rang: f.frequence.rang, id: f.id, lemme: f.lemme, glose: glose(f), ref: cheminDe(f.id) })),
));
sorties.set('index/liens-manquants.json', enJson(
  [...manquants].map(([mot, cite_par]) => ({ mot, cite_par: [...new Set(cite_par)] }))
    .sort((a, b) => b.cite_par.length - a.cite_par.length || ordreHe(a.mot, b.mot)),
));
sorties.set('index/images-a-produire.json', enJson(
  fiches.filter((f) => f.image && !f.image.fichier).map((f) => ({ id: f.id, sujet: f.image.sujet, cible: `images/${pageDe(f.id)[0]}/${f.id}.webp` })),
));

sorties.set('index.json', enJson({
  titre: "Dictionnaire hébreu d'OlimTalk",
  mode_d_emploi: 'LISEZMOI.md',
  guide_de_redaction: 'GUIDE-REDACTION.md',
  schema: 'schema/mot.schema.json',
  langues: ['he', ...LANGUES],
  fiches: fiches.length,
  racines: parRacine.size,
  lettres: lettresPresentes.map((l) => ({
    lettre: l, nom: NOMS_LETTRES[l], fiches: fiches.filter((f) => pageDe(f.id)[0] === l).length,
    pages: pages.filter((p) => p[0] === l).length, ref: `mots/${l}/index.json`,
  })),
  index: {
    formes: 'index/formes/<première lettre>.json',
    traductions: 'index/traductions/<fr|en|es|ru|ar>/<initiale>.json',
    racines: 'racines/index.json',
    natures: 'index/natures.json',
    themes: 'index/themes.json',
    niveaux: 'index/niveaux.json',
    frequence: 'index/frequence.json',
    liens_manquants: 'index/liens-manquants.json',
    images_a_produire: 'index/images-a-produire.json',
  },
}));
sorties.set('SOMMAIRE.md', sommaire());

// ── Pages lisibles ──
function pageLisible(page, liste) {
  const NATURES = { nom_propre: 'nom propre', preposition: 'préposition', numeral: 'numéral', abreviation: 'abréviation' };
  const BINYANIM = { paal: "pa'al", nifal: "nif'al", piel: "pi'el", pual: "pou'al", hifil: "hif'il", hufal: "houf'al", hitpael: "hitpa'el" };
  const FORMES = {
    feminin: 'féminin', pluriel_feminin: 'féminin pluriel', etat_construit: 'état construit', etat_construit_pluriel: 'état construit pluriel',
    present: 'présent', present_feminin: 'présent féminin', imperatif: 'impératif', nom_action: "nom d'action",
    participe_passif: 'participe passif', avec_suffixe: 'avec suffixe', abreviation: 'abréviation',
  };
  const GENRES = { masculin: 'masculin', feminin: 'féminin', masculin_et_feminin: 'masculin et féminin' };
  const versPage = (l) => (l.ref ? `[${l.mot}](../../${pageDe(l.id ?? idDe(l.mot))[0]}/${pageDe(l.id ?? idDe(l.mot))}/page.md#${l.id ?? idDe(l.mot)})` : l.mot);
  const liens = (titre, l) => (l?.length ? [`**${titre}** : ${l.map((x) => versPage(x) + (x.note ? ` (${x.note})` : '')).join(' · ')}`, ''] : []);
  const out = [
    `# ${page} — ${liste.length} fiche${liste.length > 1 ? 's' : ''}`,
    '',
    `[Sommaire](../../../SOMMAIRE.md) · lettre ${page[0]} (${NOMS_LETTRES[page[0]]}) · page écrite par \`outils/construire.mjs\`, ne pas la modifier à la main`,
    '',
  ];
  for (const f of liste) {
    const g = f.grammaire ?? {};
    const etiquette = [
      `**${NATURES[f.nature] ?? f.nature}**${f.nature_detail ? ` (${f.nature_detail})` : ''}`,
      g.genre && GENRES[g.genre], g.binyan && BINYANIM[g.binyan], g.regit?.length && `+ ${g.regit.join(', ')}`,
      f.racine && `racine ${f.racine}`, f.registre !== 'courant' && f.registre, `palier ${f.niveau}`,
      f.frequence && `fréquence ${f.frequence.rang}`,
    ].filter(Boolean).join(' · ');
    out.push('---', '', `<a id="${f.id}"></a>`, '', `## ${f.nikud ?? f.lemme}${f.nikud ? ` · ${f.lemme}` : ''}`, '');
    out.push(`${f.prononciation ? `\`${f.prononciation}\` — ` : ''}${etiquette}`, '');
    f.sens.forEach((s, i) => {
      out.push(`${i + 1}. **${s.traductions.fr.join(', ')}** — ${s.definition.fr}`);
      out.push(`   - ${s.definition.he}`);
      out.push(`   - ${['en', 'es', 'ru', 'ar'].map((l) => `${l} : ${s.traductions[l].join(', ')}`).join(' · ')}`);
      for (const x of s.exemples) out.push(`   - *${x.he}* — ${x.fr}`);
    });
    out.push('');
    if (f.formes?.length) out.push(`**Formes** : ${f.formes.map((x) => `${FORMES[x.type] ?? x.type} ${x.nikud ?? x.he}${x.note ? ` (${x.note})` : ''}`).join(' · ')}`, '');
    out.push(...liens('Synonymes', f.synonymes), ...liens('Contraires', f.antonymes), ...liens('Voir aussi', f.voir_aussi));
    out.push(...liens('Même racine', f.navigation.famille), ...liens('Homographes', f.navigation.homographes));
    if (f.expressions.length) {
      out.push('**Expressions**', '');
      for (const x of f.expressions) out.push(`- ${x.nikud ?? x.he} — ${x.fr}${x.litteral ? ` (mot à mot : ${x.litteral})` : ''}`);
      out.push('');
    }
    if (f.humour) out.push(`**Pour sourire** : ${f.humour.he} — ${f.humour.fr}`, '');
    if (f.note) out.push(`**À savoir** : ${f.note}`, '');
    if (f.origine) out.push(`**Origine** : ${[f.origine.periode, f.origine.emprunt && `emprunt (${f.origine.emprunt})`, f.origine.note].filter(Boolean).join(' · ')}`, '');
    if (f.image?.fichier) out.push(`![${glose(f)}](../../../${f.image.fichier})`, '');
    out.push(`Fiche : [${f.id}.json](${f.id}.json)${f.meta.relu ? '' : ' · non relue'}`, '');
  }
  return out.join('\n');
}

function sommaire() {
  const out = [
    '# Dictionnaire hébreu — sommaire',
    '',
    `${fiches.length} fiches · ${parRacine.size} racines · écrit par \`outils/construire.mjs\``,
    '',
  ];
  for (const l of lettresPresentes) {
    const siennes = pages.filter((p) => p[0] === l);
    out.push(`## ${l} · ${NOMS_LETTRES[l]}`, '');
    out.push(siennes.map((p) => `[${p}](mots/${l}/${p}/page.md) (${parPage.get(p).length})`).join(' · '), '');
  }
  return out.join('\n');
}

// ── Écriture, ou simple comparaison avec le disque ──
function fichiersEcrits(dossier, garder) {
  const abs = path.join(DICO, dossier);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
    .map((d) => path.relative(DICO, path.join(d.parentPath, d.name)).split(path.sep).join('/')).filter(garder);
}
const perimes = [
  ...fichiersEcrits('index', () => true),
  ...fichiersEcrits('racines', () => true),
  ...fichiersEcrits('mots', (f) => f.endsWith('/index.json') || f.endsWith('/page.md')),
].filter((f) => !sorties.has(f));
const modifies = [...sorties].filter(([f, contenu]) => {
  const abs = path.join(DICO, f);
  return !fs.existsSync(abs) || fs.readFileSync(abs, 'utf8') !== contenu;
});

if (avertissements.length) console.error(avertissements.map((a) => `attention : ${a}`).join('\n'));
if (VERIFIER) {
  if (modifies.length || perimes.length) {
    console.error([...modifies.map(([f]) => `à réécrire : ${f}`), ...perimes.map((f) => `à supprimer : ${f}`)].join('\n'));
    console.error('\nLe dictionnaire n\'est pas à jour : lancer « node dictionnaire/outils/construire.mjs ».');
    process.exit(1);
  }
} else {
  for (const [f, contenu] of modifies) {
    fs.mkdirSync(path.dirname(path.join(DICO, f)), { recursive: true });
    fs.writeFileSync(path.join(DICO, f), contenu);
  }
  for (const f of perimes) fs.rmSync(path.join(DICO, f));
}
console.log(`${fiches.length} fiches, ${pages.length} pages, ${lettresPresentes.length} lettres, ${parRacine.size} racines, ${manquants.size} renvois sans fiche.`);
console.log(VERIFIER ? 'Tout est à jour.' : `${modifies.length} fichier(s) écrit(s), ${perimes.length} supprimé(s).`);
