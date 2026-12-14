# Écrire des fiches

Ce guide vaut pour une personne comme pour une IA. On écrit trois sortes de fichiers :

| Quoi | Où | Format | À imiter |
|---|---|---|---|
| une fiche de mot | `mots/<lettre>/<page>/<mot>.json` | `schema/mot.schema.json` | `mots/א/אה/אהב.json` (verbe), `mots/ב/בי/בית.json` (nom), `mots/א/את/את-2.json` (homographe) |
| une famille de racine | `racines/<racine>.json` | `schema/racine.schema.json` | `racines/א-ה-ב.json` |
| une règle de grammaire | `grammaire/regles/<id>.json` | `schema/regle.schema.json` | `grammaire/regles/binyan-paal.json` |

## La marche à suivre

1. Prendre les mots : `node dictionnaire/outils/suivant.mjs --n 50`, ou `index/liens-manquants.json`.
2. Écrire le lot dans un fichier JSON **hors du dossier `dictionnaire`** : une liste où l'on peut mêler fiches,
   familles de racines et règles.
3. `node dictionnaire/outils/importer.mjs lot.json` : il vérifie tout le lot et ne range rien s'il reste une erreur.
4. `node dictionnaire/outils/construire.mjs` : il pose les renvois, la navigation, les index et les pages.

Ajouter un champ à des fiches qui existent (un tableau de conjugaison, une phrase d'histoire, une image) : une
liste d'objets `{"id": "אהב", "conjugaison": {…}, "histoire": […]}`, puis
`node dictionnaire/outils/completer.mjs complements.json`. Chaque champ donné remplace celui de la fiche.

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

**`conjugaison`** — pour tout verbe, le tableau complet. Chaque forme est `{"he": "…", "nikud": "…"}`, `he` en
orthographe pleine, `nikud` en orthographe grammaticale.

| Bloc | Clés |
|---|---|
| `infinitif` | une forme (לכתוב) |
| `present` | `ms`, `fs`, `mp`, `fp` |
| `passe` | `1s`, `2ms`, `2fs`, `3ms`, `3fs`, `1p`, `2mp`, `2fp`, `3p` |
| `futur` | `1s`, `2ms`, `2fs`, `3ms`, `3fs`, `1p`, `2p`, `3p` |
| `imperatif` | `ms`, `fs`, `p` |
| `exemples` | au moins trois phrases types : `temps` (infinitif, present, passe, futur, imperatif), `he`, `fr` ; une au passé et une au futur au moins |
| `note` | ce qui est irrégulier, ce que l'oral dit autrement |

`passe.3ms` est le lemme. Les formes-clés de `formes` (infinitif, présent, futur, impératif) doivent être celles
du tableau : l'outil compare. Les formes en ־נה du féminin pluriel (תכתובנה) ne se donnent pas : l'hébreu
d'aujourd'hui emploie le masculin. Un verbe sans impératif ou sans infinitif (pu'al, huf'al, יכול) omet le bloc.
Une forme dont on n'est pas sûr : `"nikud": null`, jamais une vocalisation devinée.

**`histoire`** — une ou deux phrases qui emploient le mot et racontent un fait de l'histoire d'Israël depuis
1948 : `annee`, `repere` (le fait, en français, en quelques mots), `he` (sans nikud), `fr`. Le mot de la fiche y
figure, conjugué ou accordé. Règles :

- un fait **sûr et daté**, avec un nom connu quand il y en a un (personne, lieu, opération, œuvre) ; un doute sur
  l'année, le nom ou le chiffre : choisir un autre fait ;
- ton d'un manuel d'histoire : on dit ce qui s'est passé, sans juger ; pour une guerre ou un attentat, les faits
  et la date, sans détail macabre ;
- varier : politique, guerres et accords de paix, vagues d'immigration, culture, sciences, sport, économie, vie
  quotidienne ; ne pas raconter deux fois le même fait avec les mêmes mots (`HISTOIRE.md` montre ce qui existe) ;
- une phrase simple, que quelqu'un du niveau de la fiche peut lire.

**`regles`** — identifiants de règles de grammaire à lier à la fiche (`["complement-d-objet-direct"]`). Inutile
pour ce que l'outil lie tout seul : le binyan d'un verbe, les racines faibles, le genre et le pluriel d'un nom,
l'état construit, l'accord de l'adjectif, les lettres-préfixes, les prépositions à suffixes, les pronoms
personnels, les nombres, racine et schème, orthographe pleine et nikud ; et toute règle qui cite le mot dans sa
liste `mots`.

**`image`** — pour ce qui se dessine : `{"sujet": "…", "fichier": null}`. Le sujet dit en anglais ce qu'on
voit, concrètement, en une phrase : un objet, un être, une action, une scène simple avec un seul sujet
(`a small cozy house with a red roof, a door and two windows, a tree beside it`). Pas de texte ni de lettres dans
l'image, pas de personne réelle, pas de marque. `null` pour un mot-outil ou une abstraction qui ne se montre pas.
Le style ne s'écrit pas dans la fiche : il est commun à tout le dictionnaire (`images/style.json`).

## Les images

`node dictionnaire/outils/images.mjs` donne les images à produire, les mots les plus fréquents d'abord, chacune
avec la **consigne complète** à donner au générateur (style commun + sujet de la fiche) ; la même liste est dans
`index/images-a-produire.json`. Une fois l'image produite, en carré :

```
node dictionnaire/outils/images.mjs --ranger בית maison.png --source "GPT Image 2, 2026-12-14"
node dictionnaire/outils/construire.mjs
```

L'outil la réduit à 512 px en WebP, l'écrit dans `images/<lettre>/<mot>.webp`, et note dans la fiche son chemin
(`image.fichier`) et sa provenance (`image.source`). Avant de ranger une image, la regarder : le bon sujet, un
seul, aucun texte, le style des autres. Une image ratée se refait ; on ne range pas un à-peu-près.

## Une famille de racine

`racines/<racine>.json` réunit **tous les mots courants d'une racine**, qu'ils aient déjà leur fiche ou non :

```json
{
  "racine": "א-ה-ב",
  "sens": "aimer",
  "mots": [
    { "mot": "אהב", "nikud": "אָהַב", "nature": "verbe", "binyan": "paal", "fr": "aimer" },
    { "mot": "התאהב", "nikud": "הִתְאַהֵב", "nature": "verbe", "binyan": "hitpael", "fr": "tomber amoureux" },
    { "mot": "אהבה", "nikud": "אַהֲבָה", "nature": "nom", "fr": "amour" }
  ]
}
```

- `sens` : l'idée commune de la racine, en français ; `null` si les mots n'ont plus de sens commun. `note` pour
  dire, par exemple, que deux racines différentes s'écrivent pareil.
- `mots` : d'abord les verbes, binyan par binyan (pa'al, nif'al, pi'el, pu'al, hif'il, huf'al, hitpa'el), puis
  les noms, les adjectifs, les adverbes. `mot` est l'entrée de dictionnaire (verbe au passé, orthographe
  pleine) ; `binyan` pour les verbes seulement ; `fr` une glose courte ; `id` seulement pour viser un homographe.
- Seulement des mots qui existent et s'emploient : un binyan qu'on n'a jamais vu pour cette racine ne s'écrit pas.
- L'outil ajoute les `ref`, et les fiches de la racine qu'on aurait oubliées. Réimporter une famille la remplace.

Les lettres de la racine s'écrivent sans forme finale : `ש-ל-מ`, `ה-ל-כ`.

## Une règle de grammaire

`grammaire/regles/<id>.json`. L'identifiant est en minuscules sans accents (`etat-construit`) ; certains sont
attendus par l'outil, qui lie alors la règle aux fiches concernées (voir `regles` plus haut) : `binyan-paal`,
`binyan-nifal`, `binyan-piel`, `binyan-pual`, `binyan-hifil`, `binyan-hufal`, `binyan-hitpael`, `racines-faibles`,
`genre-et-pluriel-des-noms`, `etat-construit`, `accord-de-l-adjectif`, `lettres-prefixes`,
`prepositions-avec-suffixes`, `pronoms-personnels`, `nombres`, `racine-et-scheme`, `orthographe-pleine-et-nikud`.

| Champ | Contenu |
|---|---|
| `titre`, `titre_he` | le nom de la règle ; son nom hébreu, vocalisé |
| `categorie` | ecriture, mot, nom, adjectif, pronom, preposition, verbe, binyan, phrase, nombre |
| `niveau` | le palier où on la rencontre (0 à 6) |
| `resume` | la règle en une ou deux phrases |
| `explication` | deux à quatre paragraphes, en français simple, pour un francophone |
| `points` | trois à sept points : `titre`, `texte`, et `exemples` (`he` sans nikud, `nikud`, `fr`) |
| `modele`, `conjugaison` | pour un binyan ou un temps : le verbe modèle et son tableau complet, avec ses phrases types |
| `pieges` | les fautes habituelles d'un francophone |
| `voir_aussi` | identifiants d'autres règles |
| `mots` | les mots du dictionnaire qui illustrent la règle : `{"mot": "…"}` ; leur fiche portera un lien vers la règle |

Un exemple se vocalise : c'est là qu'on voit la règle. Une phrase entière peut rester sans `nikud`. Le français
peut citer de l'hébreu vocalisé dans le texte. Corriger une règle déjà rangée : `importer.mjs lot.json --remplacer`.

## Avant de livrer un lot

- Relire chaque mot hébreu : orthographe, nikud, genre, pluriel, binyan, préposition régie.
- Relire le russe et l'arabe comme le reste : ce sont des traductions, pas des translittérations.
- Vérifier que les contraires et synonymes se répondent : si גדול renvoie à קטן, קטן renvoie à גדול.
- Relire chaque tableau de conjugaison colonne par colonne, et chaque phrase d'histoire date en main.
- `importer` ne doit rien signaler ; les « attention » se lisent et se corrigent quand elles ont raison.
