# Dictionnaire hébreu d'OlimTalk

Un dictionnaire d'hébreu moderne rangé comme un dictionnaire papier, mais fait pour être lu par un programme ou
par une IA : **un fichier par mot**, dans un dossier par lettre puis par couple de premières lettres, avec la
nature du mot, sa définition, ses traductions (français, anglais, espagnol, russe, arabe), ses formes, sa racine,
des exemples, des synonymes, des contraires, des expressions, et des renvois vers les fichiers des autres mots.
Autour des mots : le tableau de conjugaison de chaque verbe, la famille complète de chaque racine, des règles de
grammaire liées aux fiches, et des phrases d'exemple qui racontent l'histoire d'Israël depuis 1948.

**Où il en est.** Un dictionnaire d'hébreu compte environ 45 000 entrées principales, 75 000 à 80 000 avec les
expressions composées. Celui-ci se remplit par lots, des mots les plus fréquents vers les plus rares :
`SOMMAIRE.md` donne le compte du jour, `node outils/suivant.mjs` la suite. Les fiches sont rédigées par une IA et
portent `"relu": false` tant qu'une personne compétente ne les a pas relues : le nikud des mots rares, le russe
et l'arabe sont les endroits à regarder en premier.

## Comment il est rangé

```
index.json                     point d'entrée : lettres présentes, effectifs, liste des index
SOMMAIRE.md                    le même, à lire par un humain
mots/א/index.json              la lettre alef : ses pages
mots/א/אה/index.json           la page « alef-hé » : ses fiches, avec une glose
mots/א/אה/page.md              la même page, lisible comme une page de dictionnaire
mots/א/אה/אהבה.json            une fiche
racines/א-ה-ב.json             la famille d'une racine : tous ses mots courants, binyan par binyan
racines/index.json             toutes les racines, avec leur sens
grammaire/regles/binyan-paal.json   une règle de grammaire (explication, exemples, tableau, fiches liées)
grammaire/binyan-paal.md       la même, lisible ; grammaire/index.json et GRAMMAIRE.md en font le sommaire
HISTOIRE.md                    les phrases d'histoire de toutes les fiches, par année
index/histoire.json            les mêmes, pour un programme
index/binyanim.json            les verbes par binyan
index/formes/ל.json            d'une forme (לאהוב, אוהבת, אהבתי, בתים) vers sa fiche
index/traductions/fr/a.json    d'un mot français vers les fiches (de même en, es, ru, ar)
index/frequence.json           les fiches par fréquence dans l'hébreu parlé
index/natures.json  themes.json  niveaux.json
index/liens-manquants.json     mots cités par des fiches et qui n'ont pas encore la leur
index/images-a-produire.json   images attendues, avec la consigne à donner au générateur
index/images.json              images produites
images/style.json              le style commun des images ; images/<lettre>/<mot>.webp, les images
schema/                        les formats exacts : mot, racine, regle
sources/                       liste de fréquence et sa licence
outils/                        les programmes qui rangent et vérifient
```

Règles de rangement :

- Le nom du fichier est le mot, sans nikud : `אהבה.json`. Deux mots qui s'écrivent pareil reçoivent `-2`, `-3` :
  `את.json` (marque du complément) et `את-2.json` (« tu » au féminin).
- La page est faite des deux premières lettres, lettres finales ramenées à leur forme ordinaire : אם et אמת sont
  tous deux dans `mots/א/אמ/`. Un mot d'une lettre est dans `mots/ב/ב/`.
- Dans un nom de fichier, un espace devient `_`, `'` devient `׳` et `"` devient `״`.
- Un dossier n'existe que s'il contient des mots.
- Les mots sont écrits en orthographe pleine (דיבר, אישה) ; les verbes sont rangés à la 3ᵉ personne du masculin
  singulier du passé, comme dans les dictionnaires (אהב pour « aimer »).

## Pour une IA : trouver son chemin

| Je cherche | J'ouvre |
|---|---|
| un mot dont je connais l'entrée | `mots/<1re lettre>/<2 premières lettres>/<mot>.json` |
| un mot vu dans un texte (conjugué, au pluriel, avec ou sans ו / י) | `index/formes/<1re lettre>.json`, qui donne l'`id` de la fiche |
| l'hébreu d'un mot français, anglais, espagnol, russe ou arabe | `index/traductions/<langue>/<initiale>.json` |
| les mots d'une racine | `racines/<racine>.json` |
| comment se conjugue un verbe | sa fiche, champ `conjugaison` ; le binyan entier : `grammaire/regles/binyan-<nom>.json` |
| les verbes d'un binyan | `index/binyanim.json` |
| une règle de grammaire | `grammaire/index.json`, puis `grammaire/regles/<id>.json` |
| un fait d'histoire, une année | `index/histoire.json` |
| les mots d'un thème, d'une nature, d'un niveau | `index/themes.json`, `natures.json`, `niveaux.json` |
| à feuilleter | `index.json`, puis `mots/<lettre>/index.json`, puis la page |

Dans une fiche, tout renvoi porte `ref`, le chemin du fichier visé depuis ce dossier (`null` si la fiche n'existe
pas encore). Le bloc `navigation` donne le mot précédent, le suivant, la page, la racine, la famille de la racine
(`famille`, avec ou sans fiche), les homographes, et les règles de grammaire qui concernent le mot (`grammaire`).
Une règle donne en retour, dans son propre bloc `navigation`, les fiches qui lui sont liées. Préfixes d'un mot
rencontré dans un texte (ו, ה, ב, ל, כ, מ, ש) : les retirer avant de chercher, chacun a sa fiche.

## Ce que contient une fiche

| Champ | Contenu |
|---|---|
| `lemme`, `nikud`, `prononciation` | le mot, vocalisé, et ses syllabes (`a-ha-VA`, majuscules = accent) |
| `nature`, `nature_detail` | nom, verbe, adjectif, adverbe, pronom, préposition, conjonction… |
| `racine`, `grammaire`, `formes` | racine ; genre, binyan, préposition régie ; pluriel, féminin, infinitif, présent, futur… |
| `conjugaison` | verbes : infinitif, présent, passé, futur, impératif à toutes les personnes, et des phrases types |
| `registre`, `niveau`, `frequence`, `themes`, `origine` | courant, familier, soutenu… ; palier 0 à 6 ; rang de fréquence ; thèmes ; époque |
| `sens[]` | pour chaque sens : définition (hébreu, français), traductions dans les cinq langues, exemples |
| `histoire` | une ou deux phrases qui emploient le mot et racontent un fait daté de l'histoire d'Israël |
| `synonymes`, `antonymes`, `voir_aussi` | renvois vers d'autres fiches |
| `expressions` | expressions courantes où le mot apparaît |
| `humour` | une phrase amusante ou cynique avec le mot |
| `note` | piège ou remarque d'usage |
| `regles` | règles de grammaire liées à la main (les autres liens sont posés par l'outil) |
| `image` | ce que l'image doit montrer ; son fichier et sa provenance une fois produite |
| `navigation`, `meta` | écrits par les outils |

Niveaux : 0 survie (300 premiers mots), 1 A1, 2 A2, 3 B1, 4 B2, 5 C1, 6 C2.

## Les outils

Node 22, sans rien installer. Depuis la racine du dépôt :

```
node dictionnaire/outils/suivant.mjs --n 100      les prochains mots à écrire, par fréquence
node dictionnaire/outils/importer.mjs lot.json    vérifie un lot (fiches, racines, règles) et le range (tout ou rien)
node dictionnaire/outils/completer.mjs ajouts.json   ajoute des champs à des fiches existantes (tout ou rien)
node dictionnaire/outils/images.mjs               les images à produire ; --ranger en range une
node dictionnaire/outils/construire.mjs           relie fiches, racines et règles ; réécrit index et pages
node dictionnaire/outils/construire.mjs --verifier   échoue si une fiche est fausse ou un index périmé
```

Ajouter des mots, des racines ou des règles : suivre `GUIDE-REDACTION.md`. On ne modifie jamais à la main
`index.json`, `SOMMAIRE.md`, `GRAMMAIRE.md`, `HISTOIRE.md`, `index/`, les `index.json`, les `page.md`, les `.md` de
`grammaire/`, ni les blocs `navigation` et les `ref`. Les fiches, les familles de racines et les règles se
corrigent dans leur fichier, puis `construire.mjs`.

## Ce qui est sûr et ce qui ne l'est pas

Les outils vérifient la forme : le format, les lettres du nikud, les marques de personne d'un tableau de
conjugaison, la concordance entre les formes-clés et le tableau, l'existence des règles et des fiches visées.
Ils ne vérifient pas le fond : une voyelle plausible mais fausse, une date, un nom. Les phrases d'histoire sont
écrites à partir de faits connus et datés, sans source citée ; avant tout usage public, les relire avec une
chronologie de référence, et les tableaux de conjugaison avec un conjugueur (Pealim, tables de l'Académie).

## Images

Chaque fiche qui s'y prête décrit son image (`image.sujet`) ; le style, commun à toutes, est dans
`images/style.json` (illustration à plat, fond blanc, sans aucun texte, carrée). `index/images-a-produire.json`
donne pour chaque image attendue la consigne complète à passer au générateur (GPT Image ou un autre) ;
`outils/images.mjs --ranger` range une image produite dans `images/<lettre>/<mot>.webp` et l'inscrit dans la
fiche, avec sa provenance. `index/images.json` liste celles qui existent, `SOMMAIRE.md` en donne le compte.
À 30 ou 40 ko l'image, quelques milliers tiennent dans le dépôt ; au-delà, elles devront être stockées ailleurs.

## Sources

La liste de fréquence `sources/fdosh_lemmes.tsv` est le *Frequency Dictionary of Spoken Hebrew* de Juan D. Pinto
(2018, licence MIT, `sources/LICENCE-FDOSH.txt`), tiré de sous-titres de films : elle range les verbes au passé,
regroupe les pronoms sous הוא, et contient du bruit, noté dans `sources/fdosh-ecartes.tsv`.
