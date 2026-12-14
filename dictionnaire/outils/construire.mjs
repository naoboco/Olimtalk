#!/usr/bin/env node
// Relit les fiches, les familles de racines et les règles de grammaire, les relie entre elles et réécrit tout ce
// qui s'en déduit : renvois et navigation, index, pages lisibles, frise historique.
//
//   node dictionnaire/outils/construire.mjs              construit
//   node dictionnaire/outils/construire.mjs --verifier   ne touche à rien, échoue si quelque chose est faux ou périmé
import fs from 'node:fs';
import path from 'node:path';
import {
  DICO, ALPHABET, NOMS_LETTRES, LANGUES, TEMPS, lireFiches, lireDossier, verifierFiche, verifierRacine, verifierRegle, ordonner,
  comparer, cleTri, cheminDe, pageDe, idDe, enJson, glose, sansNikud, lettres,
} from './lib.mjs';

const VERIFIER = process.argv.includes('--verifier');
const erreurs = [];
const avertissements = [];

// ── Lecture et contrôle ──
const parId = new Map();
for (const { chemin, entree } of lireFiches()) {
  const r = verifierFiche(entree);
  r.erreurs.forEach((m) => erreurs.push(`${chemin} — ${m}`));
  r.avertissements.forEach((m) => avertissements.push(`${chemin} — ${m}`));
  if (r.erreurs.length) continue;
  if (cheminDe(entree.id) !== chemin) erreurs.push(`${chemin} — cette fiche devrait être dans ${cheminDe(entree.id)}`);
  parId.set(entree.id, entree);
}
const racinesEcrites = new Map();
for (const { chemin, entree } of lireDossier('racines')) {
  const e = verifierRacine(entree);
  e.forEach((m) => erreurs.push(`${chemin} — ${m}`));
  if (!e.length && chemin !== `racines/${entree.racine}.json`) erreurs.push(`${chemin} — devrait s'appeler racines/${entree.racine}.json`);
  if (!e.length) racinesEcrites.set(entree.racine, entree);
}
const regles = new Map();
for (const { chemin, entree } of lireDossier('grammaire/regles')) {
  const e = verifierRegle(entree);
  e.forEach((m) => erreurs.push(`${chemin} — ${m}`));
  if (!e.length && chemin !== `grammaire/regles/${entree.id}.json`) erreurs.push(`${chemin} — devrait s'appeler grammaire/regles/${entree.id}.json`);
  if (!e.length) regles.set(entree.id, entree);
}
for (const f of parId.values()) {
  if (f.image?.fichier && !fs.existsSync(path.join(DICO, f.image.fichier))) erreurs.push(`${cheminDe(f.id)} — image.fichier : « ${f.image.fichier} » n'existe pas`);
}
for (const f of parId.values()) for (const id of f.regles ?? []) if (!regles.has(id)) erreurs.push(`${cheminDe(f.id)} — regles : « ${id} » n'existe pas`);
for (const r of regles.values()) for (const id of r.voir_aussi ?? []) if (!regles.has(id)) erreurs.push(`grammaire/regles/${r.id}.json — voir_aussi : « ${id} » n'existe pas`);

if (erreurs.length) {
  console.error(erreurs.join('\n'));
  console.error(`\n${erreurs.length} erreur(s) : rien n'a été écrit.`);
  process.exit(1);
}

const fiches = [...parId.values()].sort(comparer);
const sorties = new Map(); // chemin relatif → contenu
const cible = (x) => x.id ?? idDe(x.mot);
const refDe = (id) => (parId.has(id) ? cheminDe(id) : null);
const cheminPage = (id) => path.posix.dirname(cheminDe(id));
const grouper = (liste, cle) => {
  const m = new Map();
  for (const x of liste) for (const k of [].concat(cle(x))) m.set(k, [...(m.get(k) ?? []), x]);
  return m;
};
const trierCles = (m, cmp) => Object.fromEntries([...m.entries()].sort(([a], [b]) => cmp(a, b)));
const ordreHe = (a, b) => (cleTri(a) < cleTri(b) ? -1 : cleTri(a) > cleTri(b) ? 1 : a < b ? -1 : a > b ? 1 : 0);
const ordreSimple = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const manquants = new Map();
const noterManquant = (mot, par) => manquants.set(mot, [...(manquants.get(mot) ?? []), par]);

// ── Familles de racines : ce qui est écrit dans racines/, complété par les fiches qui n'y figurent pas encore ──
const parRacine = grouper(fiches.filter((f) => f.racine), (f) => f.racine);
const familles = new Map();
for (const racine of [...new Set([...racinesEcrites.keys(), ...parRacine.keys()])].sort(ordreHe)) {
  const ecrite = racinesEcrites.get(racine);
  const mots = (ecrite?.mots ?? []).map(({ mot, id, nikud, nature, binyan, fr }) => ({ mot, id, nikud: nikud ?? null, nature, binyan, fr }));
  for (const f of parRacine.get(racine) ?? []) {
    if (mots.some((m) => cible(m) === f.id)) continue;
    mots.push({ mot: f.lemme, id: f.id === idDe(f.lemme) ? undefined : f.id, nikud: f.nikud, nature: f.nature, binyan: f.grammaire?.binyan, fr: glose(f) });
  }
  for (const m of mots) {
    const f = parId.get(cible(m));
    if (f && f.racine !== racine) avertissements.push(`racines/${racine}.json — « ${m.mot} » a une fiche dont la racine est ${f.racine ?? 'absente'}`);
    m.ref = refDe(cible(m));
    if (!m.ref) for (const f2 of parRacine.get(racine) ?? []) noterManquant(m.mot, f2.id);
  }
  familles.set(racine, mots);
  sorties.set(`racines/${racine}.json`, enJson({ racine, sens: ecrite?.sens ?? null, ...(ecrite?.note && { note: ecrite.note }), mots }));
}
sorties.set('racines/index.json', enJson({
  total: familles.size,
  racines: [...familles].map(([racine, mots]) => ({
    racine, sens: racinesEcrites.get(racine)?.sens ?? null, mots: mots.length, fiches: mots.filter((m) => m.ref).length, ref: `racines/${racine}.json`,
  })),
}));

// ── Règles de grammaire : celles que la fiche nomme, plus celles qui découlent de sa nature ──
const reglesDe = (f) => {
  const g = f.grammaire ?? {};
  const types = new Set((f.formes ?? []).map((x) => x.type));
  const ids = [
    ...(f.regles ?? []),
    f.nature === 'verbe' && g.binyan && `binyan-${g.binyan}`,
    f.nature === 'verbe' && g.gizra && 'racines-faibles',
    f.nature === 'nom' && 'genre-et-pluriel-des-noms',
    types.has('etat_construit') && 'etat-construit',
    f.nature === 'adjectif' && 'accord-de-l-adjectif',
    g.prefixe && 'lettres-prefixes',
    types.has('avec_suffixe') && 'prepositions-avec-suffixes',
    f.nature === 'pronom' && /personnel/.test(f.nature_detail ?? '') && 'pronoms-personnels',
    f.nature === 'numeral' && 'nombres',
    f.racine && 'racine-et-scheme',
    f.nikud && sansNikud(f.nikud).replace(/־/g, '') !== f.lemme && 'orthographe-pleine-et-nikud',
  ].filter(Boolean);
  // Une règle qui cite le mot parmi ses exemples lui est liée d'office.
  for (const r of regles.values()) if (r.mots?.some((m) => cible(m) === f.id)) ids.push(r.id);
  return [...new Set(ids)].filter((id) => regles.has(id));
};
const fichesParRegle = new Map();

// ── Liens et navigation de chaque fiche ──
const parLemme = grouper(fiches, (f) => f.lemme);
const versFiche = (f) => ({ mot: f.lemme, id: f.id, nature: f.nature, ref: cheminDe(f.id) });
fiches.forEach((f, i) => {
  for (const champ of ['synonymes', 'antonymes', 'voir_aussi']) {
    if (!f[champ]) continue;
    f[champ] = f[champ].map(({ mot, id, note }) => {
      if (!parId.has(id ?? idDe(mot))) noterManquant(mot, f.id);
      return { mot, ...(id && { id }), ...(note && { note }), ref: refDe(id ?? idDe(mot)) };
    });
  }
  f.expressions = f.expressions.map(({ ref, ...x }) => {
    const c = x.id ?? idDe(x.he);
    return parId.has(c) && c !== f.id ? { ...x, ref: cheminDe(c) } : x;
  });
  const lien = (x) => (x ? { mot: x.lemme, id: x.id, ref: cheminDe(x.id) } : null);
  const siennes = reglesDe(f);
  for (const id of siennes) fichesParRegle.set(id, [...(fichesParRegle.get(id) ?? []), f]);
  f.navigation = {
    chemin: cheminDe(f.id),
    page: `${cheminPage(f.id)}/index.json`,
    precedent: lien(fiches[i - 1]),
    suivant: lien(fiches[i + 1]),
    racine: f.racine ? `racines/${f.racine}.json` : null,
    famille: f.racine ? familles.get(f.racine).filter((m) => cible(m) !== f.id) : [],
    homographes: parLemme.get(f.lemme).filter((x) => x !== f).map(versFiche),
    grammaire: siennes.map((id) => ({ regle: id, titre: regles.get(id).titre, ref: `grammaire/regles/${id}.json` })),
  };
});
for (const f of fiches) sorties.set(cheminDe(f.id), enJson(ordonner(f)));

// ── Lettres et pages ──
const resume = (f) => ({ id: f.id, lemme: f.lemme, nikud: f.nikud, nature: f.nature, glose: glose(f), ref: cheminDe(f.id) });
const parPage = grouper(fiches, (f) => pageDe(f.id));
const pages = [...parPage.keys()].sort(ordreHe);
const lettresPresentes = ALPHABET.filter((l) => pages.some((p) => p[0] === l));
for (const page of pages) {
  const dossier = `mots/${page[0]}/${page}`;
  sorties.set(`${dossier}/index.json`, enJson({
    page, lettre: `mots/${page[0]}/index.json`, lisible: `${dossier}/page.md`, fiches: parPage.get(page).map(resume),
  }));
  sorties.set(`${dossier}/page.md`, pageLisible(page, parPage.get(page)));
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

// ── Grammaire ──
// Les binyanim se lisent dans l'ordre des grammaires : la vue d'ensemble, puis pa'al, nif'al, pi'el, pu'al, hif'il, huf'al, hitpa'el.
const ORDRE_BINYANIM = ['binyanim-vue-d-ensemble', 'binyan-paal', 'binyan-nifal', 'binyan-piel', 'binyan-pual', 'binyan-hifil', 'binyan-hufal', 'binyan-hitpael'];
const rangBinyan = (r) => (ORDRE_BINYANIM.includes(r.id) ? ORDRE_BINYANIM.indexOf(r.id) : ORDRE_BINYANIM.length);
const CATEGORIES = {
  ecriture: 'Écriture et lecture', mot: 'Formation des mots', nom: 'Le nom', adjectif: "L'adjectif", pronom: 'Les pronoms',
  preposition: 'Les prépositions', phrase: 'La phrase', verbe: 'Le verbe', binyan: 'Les binyanim', nombre: 'Les nombres',
};
const reglesTriees = [...regles.values()].sort((a, b) =>
  Object.keys(CATEGORIES).indexOf(a.categorie) - Object.keys(CATEGORIES).indexOf(b.categorie) || rangBinyan(a) - rangBinyan(b) || a.niveau - b.niveau || ordreSimple(a.id, b.id));
for (const r of reglesTriees) {
  const { navigation, ...reste } = r;
  if (reste.modele) reste.modele = { ...reste.modele, ref: refDe(cible(reste.modele)) };
  if (reste.mots) reste.mots = reste.mots.map(({ ref, ...m }) => ({ ...m, ref: refDe(cible(m)) }));
  const concernees = (fichesParRegle.get(r.id) ?? []).map((f) => ({ mot: f.lemme, id: f.id, ref: cheminDe(f.id) }));
  const complete = { ...reste, navigation: { chemin: `grammaire/regles/${r.id}.json`, lisible: `grammaire/${r.id}.md`, fiches: concernees } };
  sorties.set(`grammaire/regles/${r.id}.json`, enJson(complete));
  sorties.set(`grammaire/${r.id}.md`, regleLisible(complete));
}
sorties.set('grammaire/index.json', enJson({
  regles: reglesTriees.map((r) => ({
    id: r.id, titre: r.titre, categorie: r.categorie, niveau: r.niveau, resume: r.resume,
    fiches: (fichesParRegle.get(r.id) ?? []).length, ref: `grammaire/regles/${r.id}.json`, lisible: `grammaire/${r.id}.md`,
  })),
}));
sorties.set('GRAMMAIRE.md', [
  '# Grammaire — sommaire', '', `${regles.size} règles · écrit par \`outils/construire.mjs\``, '',
  ...Object.entries(CATEGORIES).flatMap(([c, titre]) => {
    const siennes = reglesTriees.filter((r) => r.categorie === c);
    return siennes.length ? [`## ${titre}`, '', ...siennes.map((r) => `- [${r.titre}](grammaire/${r.id}.md) — ${r.resume}`), ''] : [];
  }),
].join('\n'));

// ── Formes : de n'importe quelle forme rencontrée vers la fiche ──
const formes = new Map();
const noter = (forme, id, type) => {
  const l = lettres(forme)[0];
  if (!l) return;
  if (!formes.has(l)) formes.set(l, new Map());
  const liste = formes.get(l).get(forme) ?? [];
  if (!liste.some((x) => x.id === id && x.type === type)) liste.push({ id, type });
  formes.get(l).set(forme, liste);
};
const noterForme = (x, id, type) => {
  noter(x.he, id, type);
  if (x.nikud && sansNikud(x.nikud) !== x.he) noter(sansNikud(x.nikud), id, type);
};
for (const f of fiches) {
  noter(f.lemme, f.id, 'lemme');
  if (f.nikud && sansNikud(f.nikud) !== f.lemme) noter(sansNikud(f.nikud).replace(/־/g, ''), f.id, 'orthographe_grammaticale');
  for (const x of f.formes ?? []) noterForme(x, f.id, x.type);
  const c = f.conjugaison;
  if (!c) continue;
  if (c.infinitif) noterForme(c.infinitif, f.id, 'infinitif');
  for (const temps of TEMPS) for (const [p, x] of Object.entries(c[temps] ?? {})) noterForme(x, f.id, `${temps} ${p}`);
}
for (const [l, m] of formes) sorties.set(`index/formes/${l}.json`, enJson(trierCles(m, ordreHe)));

// ── Traductions : d'un mot français, anglais, espagnol, russe ou arabe vers les fiches ──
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
        casiers.get(c).set(k, [...(casiers.get(c).get(k) ?? []), { id: f.id, sens: i + 1 }]);
      }
    });
  }
  for (const [c, m] of casiers) sorties.set(`index/traductions/${langue}/${c}.json`, enJson(trierCles(m, (a, b) => a.localeCompare(b, langue) || ordreSimple(a, b))));
}

// ── Index transversaux ──
const ids = (m) => trierCles(new Map([...m].map(([k, v]) => [k, v.map((f) => f.id)])), ordreSimple);
sorties.set('index/natures.json', enJson(ids(grouper(fiches, (f) => f.nature))));
sorties.set('index/themes.json', enJson(ids(grouper(fiches, (f) => f.themes))));
sorties.set('index/niveaux.json', enJson(ids(grouper(fiches, (f) => String(f.niveau)))));
sorties.set('index/binyanim.json', enJson(ids(grouper(fiches.filter((f) => f.grammaire?.binyan), (f) => f.grammaire.binyan))));
sorties.set('index/frequence.json', enJson(
  fiches.filter((f) => f.frequence).sort((a, b) => a.frequence.rang - b.frequence.rang || comparer(a, b))
    .map((f) => ({ rang: f.frequence.rang, id: f.id, lemme: f.lemme, glose: glose(f), ref: cheminDe(f.id) })),
));
sorties.set('index/liens-manquants.json', enJson(
  [...manquants].map(([mot, cite_par]) => ({ mot, cite_par: [...new Set(cite_par)] }))
    .sort((a, b) => b.cite_par.length - a.cite_par.length || ordreHe(a.mot, b.mot)),
));
// Images : celles qui existent, et celles qui restent à produire, les mots les plus fréquents d'abord, avec la
// consigne complète à donner au générateur (style commun de images/style.json + sujet de la fiche).
const fichierStyle = path.join(DICO, 'images/style.json');
const style = fs.existsSync(fichierStyle) ? JSON.parse(fs.readFileSync(fichierStyle, 'utf8')) : null;
const parFrequence = (a, b) => (a.frequence?.rang ?? Infinity) - (b.frequence?.rang ?? Infinity) || comparer(a, b);
sorties.set('index/images-a-produire.json', enJson(
  fiches.filter((f) => f.image && !f.image.fichier).sort(parFrequence).map((f) => ({
    id: f.id, glose: glose(f), sujet: f.image.sujet,
    consigne: style ? style.consigne.replace('{sujet}', f.image.sujet) : f.image.sujet,
    cible: `images/${pageDe(f.id)[0]}/${f.id}.webp`,
  })),
));
const illustrees = fiches.filter((f) => f.image?.fichier);
sorties.set('index/images.json', enJson(
  illustrees.map((f) => ({ id: f.id, glose: glose(f), fichier: f.image.fichier, sujet: f.image.sujet, source: f.image.source ?? null, ref: cheminDe(f.id) })),
));

// ── Histoire : les phrases d'exemple datées, mises bout à bout, font une frise ──
const frise = fiches.flatMap((f) => (f.histoire ?? []).map((h) => ({ ...h, id: f.id, mot: f.lemme, ref: cheminDe(f.id) })))
  .sort((a, b) => a.annee - b.annee || ordreHe(a.mot, b.mot));
sorties.set('index/histoire.json', enJson(frise));
sorties.set('HISTOIRE.md', [
  "# L'histoire d'Israël par les exemples", '',
  `${frise.length} phrases datées, tirées des fiches · écrit par \`outils/construire.mjs\``, '',
  ...[...grouper(frise, (h) => h.annee)].flatMap(([annee, liste]) => [
    `## ${annee}`, '',
    ...liste.map((h) => `- **${h.repere}** — ${h.he} — ${h.fr} · [${h.mot}](${cheminPage(h.id)}/page.md#${h.id})`), '',
  ]),
].join('\n'));

sorties.set('index.json', enJson({
  titre: "Dictionnaire hébreu d'OlimTalk",
  mode_d_emploi: 'LISEZMOI.md',
  guide_de_redaction: 'GUIDE-REDACTION.md',
  schemas: { fiche: 'schema/mot.schema.json', racine: 'schema/racine.schema.json', regle: 'schema/regle.schema.json' },
  langues: ['he', ...LANGUES],
  fiches: fiches.length,
  racines: familles.size,
  regles_de_grammaire: regles.size,
  images: illustrees.length,
  lettres: lettresPresentes.map((l) => ({
    lettre: l, nom: NOMS_LETTRES[l], fiches: fiches.filter((f) => pageDe(f.id)[0] === l).length,
    pages: pages.filter((p) => p[0] === l).length, ref: `mots/${l}/index.json`,
  })),
  index: {
    formes: 'index/formes/<première lettre>.json',
    traductions: 'index/traductions/<fr|en|es|ru|ar>/<initiale>.json',
    racines: 'racines/index.json',
    grammaire: 'grammaire/index.json',
    histoire: 'index/histoire.json',
    binyanim: 'index/binyanim.json',
    natures: 'index/natures.json',
    themes: 'index/themes.json',
    niveaux: 'index/niveaux.json',
    frequence: 'index/frequence.json',
    liens_manquants: 'index/liens-manquants.json',
    images: 'index/images.json',
    images_a_produire: 'index/images-a-produire.json',
  },
}));
sorties.set('SOMMAIRE.md', [
  '# Dictionnaire hébreu — sommaire', '',
  `${fiches.length} fiches · ${familles.size} racines · ${regles.size} règles de grammaire · ${illustrees.length} images · écrit par \`outils/construire.mjs\``, '',
  "[Grammaire](GRAMMAIRE.md) · [L'histoire d'Israël par les exemples](HISTOIRE.md)", '',
  ...lettresPresentes.flatMap((l) => [
    `## ${l} · ${NOMS_LETTRES[l]}`, '',
    pages.filter((p) => p[0] === l).map((p) => `[${p}](mots/${l}/${p}/page.md) (${parPage.get(p).length})`).join(' · '), '',
  ]),
].join('\n'));

// ── Pages lisibles ──
function libelles() {
  return {
    NATURES: { nom_propre: 'nom propre', preposition: 'préposition', numeral: 'numéral', abreviation: 'abréviation' },
    BINYANIM: { paal: "pa'al", nifal: "nif'al", piel: "pi'el", pual: "pou'al", hifil: "hif'il", hufal: "houf'al", hitpael: "hitpa'el" },
    GENRES: { masculin: 'masculin', feminin: 'féminin', masculin_et_feminin: 'masculin et féminin' },
    FORMES: {
      feminin: 'féminin', pluriel_feminin: 'féminin pluriel', etat_construit: 'état construit', etat_construit_pluriel: 'état construit pluriel',
      present: 'présent', present_feminin: 'présent féminin', imperatif: 'impératif', nom_action: "nom d'action",
      participe_passif: 'participe passif', avec_suffixe: 'avec suffixe', abreviation: 'abréviation',
    },
    TEMPS: { infinitif: 'infinitif', present: 'présent', passe: 'passé', futur: 'futur', imperatif: 'impératif' },
  };
}

/** Le tableau de conjugaison, le même pour un verbe et pour le modèle d'un binyan. */
function tableauLisible(c) {
  const L = libelles();
  const v = (x) => (x ? x.nikud ?? x.he : '—');
  const lignes = [
    ['אני', '1s', '1s'], ['אתה', '2ms', '2ms'], ['את', '2fs', '2fs'], ['הוא', '3ms', '3ms'], ['היא', '3fs', '3fs'],
    ['אנחנו', '1p', '1p'], ['אתם', '2mp', '2p'], ['אתן', '2fp', '2p'], ['הם, הן', '3p', '3p'],
  ];
  const out = [];
  if (c.infinitif) out.push(`Infinitif : ${v(c.infinitif)}`, '');
  out.push('| | passé | futur |', '|---|---|---|', ...lignes.map(([qui, p, f]) => `| ${qui} | ${v(c.passe[p])} | ${v(c.futur[f])} |`), '');
  if (c.present) out.push(`Présent : ${v(c.present.ms)} (m.) · ${v(c.present.fs)} (f.) · ${v(c.present.mp)} (m. pl.) · ${v(c.present.fp)} (f. pl.)`, '');
  if (c.imperatif) out.push(`Impératif : ${v(c.imperatif.ms)} (à un homme) · ${v(c.imperatif.fs)} (à une femme) · ${v(c.imperatif.p)} (à plusieurs)`, '');
  out.push(...c.exemples.map((x) => `- *${L.TEMPS[x.temps]}* — ${x.he} — ${x.fr}`), '');
  if (c.note) out.push(`À noter : ${c.note}`, '');
  return out;
}

function pageLisible(page, liste) {
  const { NATURES, BINYANIM, GENRES, FORMES } = libelles();
  const ancre = (x) => `../../${pageDe(cible(x))[0]}/${pageDe(cible(x))}/page.md#${cible(x)}`;
  const versPage = (l) => (l.ref ? `[${l.mot}](${ancre(l)})` : l.mot);
  const liens = (titre, l, detail = (x) => x.note) => (l?.length
    ? [`**${titre}** : ${l.map((x) => versPage(x) + (detail(x) ? ` (${detail(x)})` : '')).join(' · ')}`, ''] : []);
  const out = [
    `# ${page} — ${liste.length} fiche${liste.length > 1 ? 's' : ''}`, '',
    `[Sommaire](../../../SOMMAIRE.md) · lettre ${page[0]} (${NOMS_LETTRES[page[0]]}) · page écrite par \`outils/construire.mjs\`, ne pas la modifier à la main`, '',
  ];
  for (const f of liste) {
    const g = f.grammaire ?? {};
    const etiquette = [
      `**${NATURES[f.nature] ?? f.nature}**${f.nature_detail ? ` (${f.nature_detail})` : ''}`,
      g.genre && GENRES[g.genre], g.binyan && BINYANIM[g.binyan], g.gizra, g.regit?.length && `+ ${g.regit.join(', ')}`,
      f.racine && `racine ${f.racine}`, f.registre !== 'courant' && f.registre, `palier ${f.niveau}`,
      f.frequence && `fréquence ${f.frequence.rang}`,
    ].filter(Boolean).join(' · ');
    out.push('---', '', `<a id="${f.id}"></a>`, '', `## ${f.nikud ?? f.lemme}${f.nikud ? ` · ${f.lemme}` : ''}`, '');
    out.push(`${f.prononciation ? `\`${f.prononciation}\` — ` : ''}${etiquette}`, '');
    if (f.image?.fichier) out.push(`![${glose(f)}](../../../${f.image.fichier})`, '');
    f.sens.forEach((s, i) => {
      out.push(`${i + 1}. **${s.traductions.fr.join(', ')}** — ${s.definition.fr}`);
      out.push(`   - ${s.definition.he}`);
      out.push(`   - ${['en', 'es', 'ru', 'ar'].map((l) => `${l} : ${s.traductions[l].join(', ')}`).join(' · ')}`);
      for (const x of s.exemples) out.push(`   - *${x.he}* — ${x.fr}`);
    });
    out.push('');
    for (const h of f.histoire ?? []) out.push(`**Histoire, ${h.annee}** (${h.repere}) : ${h.he} — ${h.fr}`, '');
    if (f.formes?.length) out.push(`**Formes** : ${f.formes.map((x) => `${FORMES[x.type] ?? x.type} ${x.nikud ?? x.he}${x.note ? ` (${x.note})` : ''}`).join(' · ')}`, '');
    if (f.conjugaison) out.push('**Conjugaison**', '', ...tableauLisible(f.conjugaison));
    out.push(...liens('Synonymes', f.synonymes), ...liens('Contraires', f.antonymes), ...liens('Voir aussi', f.voir_aussi));
    out.push(...liens(`Même racine${f.racine ? ` ${f.racine}` : ''}`, f.navigation.famille, (x) => [x.binyan && BINYANIM[x.binyan], x.fr].filter(Boolean).join(', ')));
    out.push(...liens('Homographes', f.navigation.homographes, () => null));
    if (f.expressions.length) {
      out.push('**Expressions**', '');
      for (const x of f.expressions) out.push(`- ${x.nikud ?? x.he} — ${x.fr}${x.litteral ? ` (mot à mot : ${x.litteral})` : ''}`);
      out.push('');
    }
    if (f.humour) out.push(`**Pour sourire** : ${f.humour.he} — ${f.humour.fr}`, '');
    if (f.note) out.push(`**À savoir** : ${f.note}`, '');
    if (f.navigation.grammaire.length) out.push(`**Grammaire** : ${f.navigation.grammaire.map((r) => `[${r.titre}](../../../grammaire/${r.regle}.md)`).join(' · ')}`, '');
    if (f.origine) out.push(`**Origine** : ${[f.origine.periode, f.origine.emprunt && `emprunt (${f.origine.emprunt})`, f.origine.note].filter(Boolean).join(' · ')}`, '');
    out.push(`Fiche : [${f.id}.json](${f.id}.json)${f.meta.relu ? '' : ' · non relue'}`, '');
  }
  return out.join('\n');
}

function regleLisible(r) {
  const versPage = (m) => (m.ref ? `[${m.mot}](../${cheminPage(cible(m))}/page.md#${cible(m)})` : m.mot);
  const out = [
    `# ${r.titre}${r.titre_he ? ` · ${r.titre_he}` : ''}`, '',
    `[Grammaire](../GRAMMAIRE.md) · ${CATEGORIES[r.categorie]} · palier ${r.niveau} · page écrite par \`outils/construire.mjs\``, '',
    `> ${r.resume}`, '', ...r.explication.flatMap((p) => [p, '']),
  ];
  for (const pt of r.points) {
    out.push(`## ${pt.titre}`, '', pt.texte, '', ...(pt.exemples ?? []).map((x) => `- ${x.nikud ?? x.he} — ${x.fr}`), '');
  }
  if (r.conjugaison) out.push(`## Tableau : ${r.modele.nikud} (${r.modele.fr})`, '', ...tableauLisible(r.conjugaison));
  if (r.pieges?.length) out.push('## Pièges', '', ...r.pieges.map((p) => `- ${p}`), '');
  if (r.voir_aussi?.length) out.push(`**Voir aussi** : ${r.voir_aussi.map((id) => `[${regles.get(id).titre}](${id}.md)`).join(' · ')}`, '');
  if (r.mots?.length) out.push(`**Exemples dans le dictionnaire** : ${r.mots.map((m) => versPage(m) + (m.note ? ` (${m.note})` : '')).join(' · ')}`, '');
  if (r.navigation.fiches.length) out.push(`**Fiches concernées** (${r.navigation.fiches.length}) : ${r.navigation.fiches.map(versPage).join(' · ')}`, '');
  return out.join('\n');
}

// ── Écriture, ou simple comparaison avec le disque ──
function fichiersEcrits(dossier, garder) {
  const abs = path.join(DICO, dossier);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
    .map((d) => path.relative(DICO, path.join(d.parentPath, d.name)).split(path.sep).join('/')).filter(garder);
}
// Ce que l'outil écrit seul et peut donc retirer ; fiches, racines et règles sont des sources, jamais supprimées ici.
const perimes = [
  ...fichiersEcrits('index', () => true),
  ...fichiersEcrits('grammaire', (f) => f.endsWith('.md') || f === 'grammaire/index.json'),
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
console.log(`${fiches.length} fiches, ${pages.length} pages, ${lettresPresentes.length} lettres, ${familles.size} racines, ${regles.size} règles, ${frise.length} phrases d'histoire, ${manquants.size} mots cités sans fiche.`);
console.log(VERIFIER ? 'Tout est à jour.' : `${modifies.length} fichier(s) écrit(s), ${perimes.length} supprimé(s).`);
