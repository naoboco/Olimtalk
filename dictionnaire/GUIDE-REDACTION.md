# Écrire des fiches

Ce guide vaut pour une personne comme pour une IA. Le format exact est dans `schema/mot.schema.json` ; trois
fiches à imiter : `mots/א/אה/אהב.json` (verbe), `mots/ב/בי/בית.json` (nom), `mots/א/את/את-2.json` (homographe).

## La marche à suivre

1. Prendre les mots : `node dictionnaire/outils/suivant.mjs --n 50`, ou `index/liens-manquants.json`.
2. Écrire le lot dans un fichier JSON **hors du dossier `dictionnaire`** : une liste de fiches.
3. `node dictionnaire/outils/importer.mjs lot.json` : il vérifie tout le lot et ne range rien s'il reste une erreur.
4. `node dictionnaire/outils/construire.mjs` : il pose les renvois, la navigation, les index et les pages.

Ne pas écrire `navigation`, `meta` ni les `ref` : les outils s'en chargent. `id` ne s'écrit que pour un homographe.

## Règle d'or

Ne rien inventer. Un champ dont on n'est pas sûr se laisse vide : `"nikud": null`, pas d'`origine`, une liste
vide de synonymes. Une expression, une étymologie ou une vocalisation fausse coûte plus cher qu'un vide.

## Champ par champ

**`lemme`** — l'entrée de dictionnaire, sans nikud, en orthographe pleine (règles 2017 de l'Académie) : דיבר,
שולחן, אישה, אימא, מילה, צוהריים. Nom au singulier, adjectif au masculin singulier, **verbe à la 3ᵉ personne du
masculin singulier du passé** (אהב, דיבר, הזמין). La graphie courante qui s'en écarte (אמא) va dans `formes` avec
le type `variante`.

**`id`** — seulement pour un homographe : le mot le plus fréquent garde le nom simple, les autres prennent `-2`,
`-3` (`"id": "ספר-2"`). Deux mots sont homographes s'ils s'écrivent pareil sans nikud et sont des mots
différents (אֶת / אַתְּ) ; deux sens d'un même mot vont dans `sens`.

**`nikud`** — le lemme vocalisé en **orthographe grammaticale**, celle des dictionnaires : les ו et י ajoutés
par l'orthographe pleine disparaissent (דִּבֵּר, שֻׁלְחָן, אִשָּׁה, מִלָּה, בֹּקֶר). Ne pas oublier le dagesh
(léger en début de mot dans ב ג ד כ פ ת, fort des binyanim et des schèmes), le point du ש, le ךְ final, le patah
furtif (יוֹדֵעַ). En cas de doute : `null`.

**`prononciation`** — syllabes séparées par des tirets, la syllabe accentuée en majuscules : `a-ha-VA`,
`BA-yit`, `di-BER`. Voyelles a e i o u (u se lit « ou »), `kh` pour ח et כ, `sh`, `ts`, `g` toujours dur.
Un mot d'une syllabe sans accent propre s'écrit en minuscules (`be`, `et`).

**`nature`** — nom, nom_propre, verbe, adjectif, adverbe, pronom, preposition, conjonction, interjection,
particule, article, numeral, locution, abreviation. `nature_detail` précise en français quand c'est utile
(« pronom interrogatif »). Si un sens a une autre nature que la fiche, la donner dans ce sens.

**`racine`** — `א-ה-ב`, lettres ordinaires (pas de finales). `null` pour un emprunt, un mot-outil sans racine
vivante, un nom propre étranger.

**`grammaire` et `formes`** — selon la nature :

| Nature | `grammaire` | `formes` attendues |
|---|---|---|
| nom | `genre` (obligatoire) ; `nombre` si le mot n'existe qu'au pluriel ou au duel | `pluriel` ; `etat_construit` s'il change (בֵּית, אַהֲבַת) ; `etat_construit_pluriel`, `duel` si utiles |
| verbe | `binyan` (obligatoire), `gizra` si la racine est faible, `regit` | `infinitif`, `present`, `futur` (obligatoires) ; `present_feminin`, `imperatif`, `nom_action`, `participe_passif` si utiles |
| adjectif | `regit` s'il y a lieu | `feminin` (obligatoire), `pluriel`, `pluriel_feminin` |
| préposition | `prefixe: true` si elle s'écrit collée | `avec_suffixe` : les formes courantes (שלי, לך, עליו…), avec `note` |
| autres | `invariable: true` | — |

Chaque forme : `he` (orthographe pleine, sans nikud) et `nikud` (orthographe grammaticale). Les deux doivent
avoir les mêmes lettres, aux ו et י près ; l'outil le contrôle.

**`registre`** — courant, familier, argot, soutenu, litteraire, biblique, administratif, technique, vulgaire.

**`frequence`** — `{"source": "fdosh", "rang": N}`, le rang lu dans `sources/fdosh_lemmes.tsv` (colonne 2).
Si la liste écrit le mot autrement, ajouter `lemme_source` : כול pour כל, סדר pour בסדר, הוא pour tous les
pronoms personnels. `null` si le mot n'y est pas.

**`niveau`** — d'après le rang : jusqu'à 300 → 0 ; 800 → 1 ; 1 500 → 2 ; 3 000 → 3 ; 5 000 → 4. Sans rang, au
jugé (5 pour la langue soutenue, 6 pour le rare et le littéraire). Un mot vital pour un nouvel immigrant
(תור, קופת חולים) peut descendre d'un ou deux paliers.

**`themes`** — un à trois parmi : grammaire, personnes, famille, corps, sante, nourriture, maison, ville,
transports, travail, argent, administration, ecole, temps, nombres, nature, animaux, emotions, pensee,
communication, mouvement, actions, qualites, religion, societe, loisirs, vetements, technologie, securite,
politesse, lieux.

**`origine`** — `periode` (biblique, mishnaique, medievale, moderne), `emprunt` (langue d'origine), `note`.
Seulement si c'est sûr.

**`sens`** — un à quatre sens, le plus courant d'abord. Pour chacun :

- `definition.he` : une définition simple, en hébreu de tous les jours, comme dans un dictionnaire pour élèves ;
  `definition.fr` : la même en français.
- `traductions` : les cinq langues, une à trois traductions chacune, sous leur forme de dictionnaire. Verbes :
  infinitif en français et en espagnol, `to love` en anglais, infinitif en russe, passé à la 3ᵉ personne du
  masculin en arabe. Arabe standard, sans voyelles. Une précision se met entre parenthèses : `grand (âge)`.
  Un mot qui ne se traduit pas : `(ne se traduit pas)` et son équivalent dans chaque langue.
- `exemples` : une à trois phrases courtes, naturelles, utiles à quelqu'un qui vit en Israël ; `he` sans nikud,
  `fr` sa traduction. Le mot de la fiche doit y figurer (conjugué ou accordé, bien sûr).

**`synonymes`, `antonymes`, `voir_aussi`** — `{"mot": "…", "note": "…"}`. `mot` est l'entrée de dictionnaire
du mot visé (verbe au passé, orthographe pleine), pour que le renvoi tombe sur sa fiche ; `id` seulement pour viser
un homographe. `note` dit la nuance en français. Liste vide s'il n'y en a pas : ne pas forcer.

**`expressions`** — deux à huit expressions réellement courantes : `he`, `fr`, et `litteral` quand le mot à mot
éclaire. Mots composés compris (בית ספר).

**`humour`** — une phrase amusante ou cynique qui emploie le mot, `he` et `fr`. Elle doit rester juste comme
exemple de langue.

**`note`** — le piège pour un francophone, l'homographe à ne pas confondre, la préposition inattendue.

**`image`** — pour ce qui se dessine : `{"sujet": "…", "fichier": null}`, le sujet décrit en anglais, concret,
sans texte ni lettres dans l'image. `null` pour un mot-outil ou une abstraction qui ne se montre pas.

## Avant de livrer un lot

- Relire chaque mot hébreu : orthographe, nikud, genre, pluriel, binyan, préposition régie.
- Relire le russe et l'arabe comme le reste : ce sont des traductions, pas des translittérations.
- Vérifier que les contraires et synonymes se répondent : si גדול renvoie à קטן, קטן renvoie à גדול.
- `importer` ne doit rien signaler ; les « attention » se lisent et se corrigent quand elles ont raison.
