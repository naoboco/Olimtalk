// Ce que partagent les outils du dictionnaire : alphabet, rangement, validation d'une fiche.
// Aucune dépendance : Node 22 suffit, le dossier « dictionnaire » peut être copié tel quel ailleurs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DICO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ALPHABET = [...'אבגדהוזחטיכלמנסעפצקרשת'];
export const NOMS_LETTRES = {
  א: 'alef', ב: 'bet', ג: 'guimel', ד: 'dalet', ה: 'hé', ו: 'vav', ז: 'zayin', ח: 'het', ט: 'tet', י: 'yod', כ: 'kaf',
  ל: 'lamed', מ: 'mem', נ: 'noun', ס: 'samekh', ע: 'ayin', פ: 'pé', צ: 'tsadi', ק: 'qof', ר: 'resh', ש: 'shin', ת: 'tav',
};
export const LANGUES = ['fr', 'en', 'es', 'ru', 'ar'];
export const THEMES = [
  'grammaire', 'personnes', 'famille', 'corps', 'sante', 'nourriture', 'maison', 'ville', 'transports', 'travail', 'argent',
  'administration', 'ecole', 'temps', 'nombres', 'nature', 'animaux', 'emotions', 'pensee', 'communication', 'mouvement',
  'actions', 'qualites', 'religion', 'societe', 'loisirs', 'vetements', 'technologie', 'securite', 'politesse', 'lieux',
];

const FINALES = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const SHVA = 'ְ', QAMATS = 'ָ', DAGESH = 'ּ', SHIN = 'ׁ', SIN = 'ׂ', MAQAF = '־';
const HATAFS = 'ֱֲֳ';
const VOYELLES = /[ְ-ׇֻ]/;
const POINTS = /[֑-ׇֽֿׁׂׅׄ]/g;
const HEBREU = /[א-ת]/;

/** Retire les points-voyelles, garde les lettres. */
export const sansNikud = (s) => s.normalize('NFC').replace(POINTS, '');
/** Les seules lettres hébraïques, finales ramenées à leur forme ordinaire : c'est ce qui range un mot. */
export const lettres = (s) => [...sansNikud(s)].map((c) => FINALES[c] ?? c).filter((c) => ALPHABET.includes(c)).join('');
/** Clé de tri alphabétique : les lettres hébraïques se suivent dans l'ordre de l'alphabet une fois les finales ramenées. */
export const cleTri = (s) => [...sansNikud(s)].map((c) => FINALES[c] ?? c).filter((c) => c === ' ' || ALPHABET.includes(c)).join('');
export const comparer = (a, b) => {
  const [x, y] = [cleTri(a.lemme), cleTri(b.lemme)];
  return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};

/** Identifiant (et nom de fichier) d'un lemme. Les guillemets droits sont interdits dans un nom de fichier sous Windows. */
export const idDe = (lemme) => lemme.trim().replace(/\s+/g, '_').replace(/"/g, '״').replace(/'/g, '׳');
const sansSuffixe = (id) => id.replace(/-\d+$/, '');
/** Page du dictionnaire : les deux premières lettres (une seule pour un mot d'une lettre). */
export const pageDe = (id) => lettres(sansSuffixe(id)).slice(0, 2);
export function cheminDe(id) {
  const page = pageDe(id);
  if (!page) throw new Error(`identifiant sans lettre hébraïque : ${id}`);
  return `mots/${page[0]}/${page}/${id}.json`;
}

export const lireJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const enJson = (o) => JSON.stringify(o, null, 2) + '\n';

/** Toutes les fiches du disque, sous la forme { chemin, entree }. */
export function lireFiches() {
  const base = path.join(DICO, 'mots');
  const out = [];
  if (!fs.existsSync(base)) return out;
  for (const l of fs.readdirSync(base)) {
    const dl = path.join(base, l);
    if (!fs.statSync(dl).isDirectory()) continue;
    for (const p of fs.readdirSync(dl)) {
      const dp = path.join(dl, p);
      if (!fs.statSync(dp).isDirectory()) continue;
      for (const f of fs.readdirSync(dp)) {
        if (!f.endsWith('.json') || f === 'index.json') continue;
        const chemin = `mots/${l}/${p}/${f}`;
        out.push({ chemin, entree: lireJson(path.join(DICO, chemin)) });
      }
    }
  }
  return out;
}

/** Les fichiers JSON d'un dossier (hors index.json), sous la forme { chemin, entree }. */
export function lireDossier(dossier) {
  const abs = path.join(DICO, dossier);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs).filter((f) => f.endsWith('.json') && f !== 'index.json').sort()
    .map((f) => ({ chemin: `${dossier}/${f}`, entree: lireJson(path.join(abs, f)) }));
}

// ── Schéma : un petit interprète du sous-ensemble de JSON Schema que la fiche utilise ──
const typeDe = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

const schemas = new Map();
export function schema(nom) {
  if (!schemas.has(nom)) schemas.set(nom, lireJson(path.join(DICO, 'schema', nom)));
  return schemas.get(nom);
}

export function validerSchema(v, s, tout = s, ou = '') {
  if (s.$ref) {
    const [fichier, pointeur] = s.$ref.split('#');
    if (fichier) tout = schema(fichier);
    s = tout.$defs[pointeur.split('/').pop()];
  }
  const ici = ou || 'fiche';
  if (s.anyOf) {
    return s.anyOf.some((x) => validerSchema(v, x, tout, ou).length === 0) ? [] : [`${ici} : aucune des formes admises ne convient`];
  }
  const t = typeDe(v);
  const e = [];
  if (s.type) {
    const types = [].concat(s.type);
    if (!types.includes(t) && !(t === 'integer' && types.includes('number'))) return [`${ici} : type « ${t} », attendu « ${types.join(' | ')} »`];
  }
  if ('const' in s && v !== s.const) e.push(`${ici} : doit valoir ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(v)) e.push(`${ici} : « ${v} » n'est pas dans ${s.enum.join(', ')}`);
  if (t === 'string') {
    if (s.minLength && v.length < s.minLength) e.push(`${ici} : texte trop court`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) e.push(`${ici} : « ${v} » ne respecte pas le format ${s.pattern}`);
  }
  if (t === 'integer') {
    if (s.minimum !== undefined && v < s.minimum) e.push(`${ici} : inférieur à ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) e.push(`${ici} : supérieur à ${s.maximum}`);
  }
  if (t === 'array') {
    if (s.minItems && v.length < s.minItems) e.push(`${ici} : au moins ${s.minItems} élément(s)`);
    if (s.items) v.forEach((x, i) => e.push(...validerSchema(x, s.items, tout, `${ou}[${i}]`)));
  }
  if (t === 'object') {
    for (const k of s.required ?? []) if (!(k in v)) e.push(`${ici} : champ « ${k} » manquant`);
    for (const [k, x] of Object.entries(v)) {
      const sous = s.properties?.[k];
      if (sous) e.push(...validerSchema(x, sous, tout, ou ? `${ou}.${k}` : k));
      else if (s.additionalProperties === false) e.push(`${ici} : champ inconnu « ${k} »`);
    }
  }
  return e;
}

// ── Nikud : contrôles mécaniques (ils ne jugent pas la grammaire) ──
/** Lettres seules, sans ו ni י : une forme vocalisée et sa graphie pleine doivent s'y retrouver égales. */
const squelette = (s) => lettres(s).replace(/[וי]/g, '');

export function verifierNikud(pointe, brut, ou) {
  const e = [];
  if (pointe !== pointe.normalize('NFC')) e.push(`${ou} : nikud non normalisé (NFC)`);
  if (/[יִ-ﭏ]/.test(pointe)) e.push(`${ou} : formes de présentation interdites`);
  if (brut !== undefined && squelette(pointe) !== squelette(brut)) e.push(`${ou} : « ${pointe} » n'a pas les lettres de « ${brut} »`);
  for (const mot of pointe.split(new RegExp(`[\\s${MAQAF}-]+`)).filter((m) => HEBREU.test(m))) {
    const sigle = /["״]/.test(mot);
    const L = [];
    for (const c of mot) {
      if (HEBREU.test(c)) L.push([c, '']);
      else if (L.length && c.match(POINTS)) L.at(-1)[1] += c;
    }
    if (!sigle && L.length > 1 && L.every(([, p]) => !p)) e.push(`${ou} : « ${mot} » ne porte aucun point`);
    L.forEach(([c, p], i) => {
      const fin = i === L.length - 1;
      if (c in FINALES && !fin) e.push(`${ou} : lettre finale au milieu de « ${mot} »`);
      if (p.includes(DAGESH) && ('אחע'.includes(c) || (c === 'ה' && !fin))) e.push(`${ou} : dagesh dans ${c} (« ${mot} »)`);
      if (sigle) return;
      if (c === 'ש' && p.includes(SHIN) === p.includes(SIN)) e.push(`${ou} : ש sans point shin/sin dans « ${mot} »`);
      if (c !== 'ש' && (p.includes(SHIN) || p.includes(SIN))) e.push(`${ou} : point shin/sin hors de ש dans « ${mot} »`);
      if (i === 0 && 'אהחע'.includes(c) && p.includes(SHVA)) e.push(`${ou} : gutturale initiale avec shva simple dans « ${mot} »`);
      if ([...p].some((x) => HATAFS.includes(x)) && !'אהחע'.includes(c)) e.push(`${ou} : hataf sous ${c} dans « ${mot} »`);
      if (fin && c === 'ך' && !p.includes(SHVA) && !p.includes(QAMATS)) e.push(`${ou} : ך final sans shva ni kamatz dans « ${mot} »`);
      if ([...p].filter((x) => VOYELLES.test(x)).length > 1) e.push(`${ou} : deux voyelles sur une lettre dans « ${mot} »`);
    });
  }
  return e;
}

// ── Une fiche entière ──
const ECRITURES = {
  fr: /[a-zà-ÿœ]/i, en: /[a-z]/i, es: /[a-záéíóúüñ]/i, ru: /[а-яё]/i, ar: /[؀-ۿ]/,
};

// ── Conjugaison : chaque personne porte une marque que l'on peut contrôler sans connaître le verbe ──
const MARQUES = {
  present: { fs: /[תה]$/, mp: /ים$/, fp: /ות$/ },
  passe: { '1s': /תי$/, '2ms': /ת$/, '2fs': /ת$/, '3fs': /ה$/, '1p': /נו$/, '2mp': /תם$/, '2fp': /תן$/, '3p': /ו$/ },
  futur: { '1s': /^א/, '2ms': /^ת/, '2fs': /^ת.*י$/, '3ms': /^י/, '3fs': /^ת/, '1p': /^נ/, '2p': /^ת.*ו$/, '3p': /^י.*ו$/ },
  imperatif: { fs: /י$/, p: /ו$/ },
};
export const TEMPS = ['present', 'passe', 'futur', 'imperatif'];

export function verifierConjugaison(c, ou = 'conjugaison') {
  const e = [];
  const forme = (x, ici, marque) => {
    if (!HEBREU.test(x.he) || x.he !== sansNikud(x.he)) e.push(`${ici}.he : hébreu sans nikud attendu`);
    if (x.nikud) e.push(...verifierNikud(x.nikud, x.he, `${ici}.nikud`));
    if (marque && !marque.test(x.he)) e.push(`${ici} : « ${x.he} » n'a pas la marque de cette personne`);
  };
  if (c.infinitif) forme(c.infinitif, `${ou}.infinitif`, /^ל/);
  for (const temps of TEMPS) for (const [p, x] of Object.entries(c[temps] ?? {})) forme(x, `${ou}.${temps}.${p}`, MARQUES[temps][p]);
  c.exemples.forEach((x, i) => {
    if (!HEBREU.test(x.he) || x.he !== sansNikud(x.he)) e.push(`${ou}.exemples[${i}].he : hébreu sans nikud attendu`);
    if (!c[x.temps]) e.push(`${ou}.exemples[${i}] : exemple au « ${x.temps} », temps absent du tableau`);
  });
  for (const temps of ['passe', 'futur']) if (!c.exemples.some((x) => x.temps === temps)) e.push(`${ou}.exemples : il manque une phrase au « ${temps} »`);
  return e;
}

/** Une famille de racine (racines/<racine>.json). */
export function verifierRacine(r) {
  const erreurs = validerSchema(r, schema('racine.schema.json'));
  if (erreurs.length) return erreurs;
  r.mots.forEach((m, i) => {
    if (!HEBREU.test(m.mot) || m.mot !== sansNikud(m.mot)) erreurs.push(`mots[${i}].mot : lemme hébreu sans nikud attendu`);
    if (m.nikud) erreurs.push(...verifierNikud(m.nikud, m.mot, `mots[${i}].nikud`));
    if (m.nature === 'verbe' && !m.binyan) erreurs.push(`mots[${i}] : binyan manquant pour le verbe « ${m.mot} »`);
    if (m.nature !== 'verbe' && m.binyan) erreurs.push(`mots[${i}] : binyan donné pour un mot qui n'est pas un verbe`);
  });
  const vus = r.mots.map((m) => m.id ?? idDe(m.mot));
  vus.forEach((x, i) => { if (vus.indexOf(x) !== i) erreurs.push(`mots : « ${x} » figure deux fois`); });
  return erreurs;
}

/** Une règle de grammaire (grammaire/regles/<id>.json). */
export function verifierRegle(r) {
  const erreurs = validerSchema(r, schema('regle.schema.json'));
  if (erreurs.length) return erreurs;
  r.points.forEach((pt, i) => (pt.exemples ?? []).forEach((x, j) => {
    const ou = `points[${i}].exemples[${j}]`;
    if (!HEBREU.test(x.he) || x.he !== sansNikud(x.he)) erreurs.push(`${ou}.he : hébreu sans nikud attendu`);
    if (x.nikud) erreurs.push(...verifierNikud(x.nikud, x.he, `${ou}.nikud`));
  }));
  if (r.conjugaison) erreurs.push(...verifierConjugaison(r.conjugaison));
  if (r.conjugaison && !r.modele) erreurs.push('modele : à donner avec le tableau de conjugaison');
  if (r.modele) erreurs.push(...verifierNikud(r.modele.nikud, r.modele.mot, 'modele.nikud'));
  if (r.voir_aussi?.includes(r.id)) erreurs.push('voir_aussi : la règle renvoie à elle-même');
  return erreurs;
}

let rangs;
/** Renvoie { erreurs, avertissements } pour une fiche. */
export function verifierFiche(f) {
  const erreurs = validerSchema(f, schema('mot.schema.json'));
  const avertissements = [];
  if (erreurs.length) return { erreurs, avertissements };

  const attendu = idDe(f.lemme);
  if (f.id !== attendu && !new RegExp(`^${attendu.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-([2-9]|[1-9]\\d+)$`).test(f.id)) {
    erreurs.push(`id « ${f.id} » : attendu « ${attendu} » (ou « ${attendu}-2 » pour un homographe)`);
  }
  if (f.nikud) erreurs.push(...verifierNikud(f.nikud, f.lemme, 'nikud'));
  if (f.racine && /[ךםןףץ]/.test(f.racine)) erreurs.push('racine : pas de lettre finale');
  if (f.frequence?.source === 'fdosh') {
    // Le rang annoncé doit être celui de la liste source.
    rangs ??= new Map(fs.readFileSync(path.join(DICO, 'sources', 'fdosh_lemmes.tsv'), 'utf8').split('\n').slice(1).filter(Boolean)
      .map((l) => l.split('\t')).map(([lemme, rang]) => [lemme, Number(rang)]));
    const source = f.frequence.lemme_source ?? f.lemme;
    if (rangs.get(source) !== f.frequence.rang) {
      erreurs.push(`frequence : « ${source} » a le rang ${rangs.get(source) ?? 'absent'} dans la liste, pas ${f.frequence.rang} (lemme_source si le lemme de la liste diffère)`);
    }
  }
  for (const [i, x] of (f.formes ?? []).entries()) {
    if (!HEBREU.test(x.he) || x.he !== sansNikud(x.he)) erreurs.push(`formes[${i}].he : hébreu sans nikud attendu`);
    if (x.nikud) erreurs.push(...verifierNikud(x.nikud, x.he, `formes[${i}].nikud`));
  }

  const g = f.grammaire ?? {};
  const types = new Set((f.formes ?? []).map((x) => x.type));
  if (f.nature === 'verbe') {
    if (!g.binyan) erreurs.push('verbe : grammaire.binyan manquant');
    for (const t of ['infinitif', 'present', 'futur']) if (!types.has(t)) erreurs.push(`verbe : forme « ${t} » manquante`);
    if (!f.racine) avertissements.push('verbe sans racine');
  }
  if (f.conjugaison) {
    const c = f.conjugaison;
    if (f.nature !== 'verbe') erreurs.push('conjugaison : réservée aux verbes');
    erreurs.push(...verifierConjugaison(c));
    if (c.passe['3ms'].he !== f.lemme) erreurs.push(`conjugaison.passe.3ms : « ${c.passe['3ms'].he} » devrait être le lemme « ${f.lemme} »`);
    if (f.nikud && c.passe['3ms'].nikud && c.passe['3ms'].nikud !== f.nikud) erreurs.push('conjugaison.passe.3ms.nikud : diffère du nikud de la fiche');
    // Les formes-clés et le tableau doivent dire la même chose.
    const cles = { infinitif: c.infinitif, present: c.present?.ms, present_feminin: c.present?.fs, futur: c.futur['3ms'], imperatif: c.imperatif?.ms };
    for (const x of f.formes ?? []) {
      const dansTableau = cles[x.type];
      if (dansTableau && dansTableau.he !== x.he) erreurs.push(`formes « ${x.type} » : « ${x.he} », mais le tableau donne « ${dansTableau.he} »`);
      if (dansTableau && dansTableau.nikud && x.nikud && dansTableau.nikud !== x.nikud) erreurs.push(`formes « ${x.type} » : nikud « ${x.nikud} », mais le tableau donne « ${dansTableau.nikud} »`);
    }
  }
  (f.histoire ?? []).forEach((h, i) => {
    if (!HEBREU.test(h.he) || h.he !== sansNikud(h.he)) erreurs.push(`histoire[${i}].he : hébreu sans nikud attendu`);
    if (!ECRITURES.fr.test(h.fr) || !ECRITURES.fr.test(h.repere)) erreurs.push(`histoire[${i}] : fr et repere en français`);
  });
  if (f.nature === 'nom' && !g.genre) erreurs.push('nom : grammaire.genre manquant');
  if (f.nature === 'adjectif' && !g.invariable && !types.has('feminin')) erreurs.push('adjectif : forme « feminin » manquante');
  for (const t of f.themes) if (!THEMES.includes(t)) avertissements.push(`thème inconnu « ${t} »`);
  if (!f.themes.length) avertissements.push('aucun thème');

  const texte = (t, ou) => {
    if (!HEBREU.test(t.he)) erreurs.push(`${ou}.he : pas d'hébreu`);
    if (t.he !== sansNikud(t.he)) erreurs.push(`${ou}.he : sans nikud (le nikud va dans « nikud »)`);
    if (t.nikud) erreurs.push(...verifierNikud(t.nikud, t.he, `${ou}.nikud`));
    // Une traduction peut citer un mot hébreu (« précédé de ה ») : on vérifie seulement qu'elle est bien dans sa langue.
    for (const l of LANGUES) if (t[l] !== undefined && !ECRITURES[l].test(t[l])) erreurs.push(`${ou}.${l} : écriture inattendue`);
  };
  f.sens.forEach((s, i) => {
    texte(s.definition, `sens[${i}].definition`);
    s.exemples.forEach((x, j) => texte(x, `sens[${i}].exemples[${j}]`));
    for (const l of LANGUES) {
      for (const m of s.traductions[l]) {
        if (!ECRITURES[l].test(m) || HEBREU.test(m)) erreurs.push(`sens[${i}].traductions.${l} : « ${m} » n'est pas dans la bonne écriture`);
      }
    }
  });
  if (f.humour) texte(f.humour, 'humour');
  for (const champ of ['synonymes', 'antonymes', 'voir_aussi']) {
    for (const [i, l] of (f[champ] ?? []).entries()) {
      if (!HEBREU.test(l.mot) || l.mot !== sansNikud(l.mot)) erreurs.push(`${champ}[${i}].mot : lemme hébreu sans nikud attendu`);
      if ((l.id ?? idDe(l.mot)) === f.id) erreurs.push(`${champ}[${i}] : la fiche renvoie à elle-même`);
    }
  }
  for (const [i, x] of f.expressions.entries()) {
    if (!HEBREU.test(x.he) || x.he !== sansNikud(x.he)) erreurs.push(`expressions[${i}].he : hébreu sans nikud attendu`);
    if (x.nikud) erreurs.push(...verifierNikud(x.nikud, x.he, `expressions[${i}].nikud`));
  }
  if (f.image && HEBREU.test(f.image.sujet)) erreurs.push('image.sujet : en anglais');
  return { erreurs, avertissements };
}

/** Les champs d'une fiche dans leur ordre de lecture ; « navigation » est toujours recalculé. */
const ORDRE = ['id', 'lemme', 'nikud', 'prononciation', 'nature', 'nature_detail', 'racine', 'grammaire', 'formes', 'conjugaison', 'registre',
  'niveau', 'frequence', 'themes', 'origine', 'sens', 'histoire', 'synonymes', 'antonymes', 'voir_aussi', 'expressions', 'humour', 'note', 'regles',
  'image', 'navigation', 'meta'];
export function ordonner(f) {
  const out = {};
  for (const k of ORDRE) if (k in f) out[k] = f[k];
  for (const k of Object.keys(f)) if (!(k in out)) out[k] = f[k];
  return out;
}

/** Première traduction française du premier sens : la glose courte des index. */
export const glose = (f, langue = 'fr') => f.sens[0].traductions[langue].slice(0, 3).join(', ');
