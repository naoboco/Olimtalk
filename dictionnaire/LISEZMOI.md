# Dictionnaire hébreu d'OlimTalk

Un dictionnaire d'hébreu moderne rangé comme un dictionnaire papier, mais fait pour être lu par un programme ou
par une IA : **un fichier par mot**, dans un dossier par lettre puis par couple de premières lettres, avec la
nature du mot, sa définition, ses traductions (français, anglais, espagnol, russe, arabe), ses formes, sa racine,
des exemples, des synonymes, des contraires, des expressions, et des renvois vers les fichiers des autres mots.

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
racines/א-ה-ב.json             tous les mots d'une racine
index/formes/ל.json            d'une forme (לאהוב, אוהבת, בתים) vers sa fiche
index/traductions/fr/a.json    d'un mot français vers les fiches (de même en, es, ru, ar)
index/frequence.json           les fiches par fréquence dans l'hébreu parlé
index/natures.json  themes.json  niveaux.json
index/liens-manquants.json     mots cités par des fiches et qui n'ont pas encore la leur
index/images-a-produire.json   images attendues
schema/mot.schema.json         le format exact d'une fiche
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
| les mots d'un thème, d'une nature, d'un niveau | `index/themes.json`, `natures.json`, `niveaux.json` |
| à feuilleter | `index.json`, puis `mots/<lettre>/index.json`, puis la page |

Dans une fiche, tout renvoi porte `ref`, le chemin du fichier visé depuis ce dossier (`null` si la fiche n'existe
pas encore). Le bloc `navigation` donne le mot précédent, le suivant, la page, la racine, les mots de la même
racine et les homographes. Préfixes d'un mot rencontré dans un texte (ו, ה, ב, ל, כ, מ, ש) : les retirer avant de
chercher, chacun a sa fiche.

## Ce que contient une fiche

| Champ | Contenu |
|---|---|
| `lemme`, `nikud`, `prononciation` | le mot, vocalisé, et ses syllabes (`a-ha-VA`, majuscules = accent) |
| `nature`, `nature_detail` | nom, verbe, adjectif, adverbe, pronom, préposition, conjonction… |
| `racine`, `grammaire`, `formes` | racine ; genre, binyan, préposition régie ; pluriel, féminin, infinitif, présent, futur… |
| `registre`, `niveau`, `frequence`, `themes`, `origine` | courant, familier, soutenu… ; palier 0 à 6 ; rang de fréquence ; thèmes ; époque |
| `sens[]` | pour chaque sens : définition (hébreu, français), traductions dans les cinq langues, exemples |
| `synonymes`, `antonymes`, `voir_aussi` | renvois vers d'autres fiches |
| `expressions` | expressions courantes où le mot apparaît |
| `humour` | une phrase amusante ou cynique avec le mot |
| `note` | piège ou remarque d'usage |
| `image` | ce que l'image doit montrer, et son fichier une fois produite |
| `navigation`, `meta` | écrits par les outils |

Niveaux : 0 survie (300 premiers mots), 1 A1, 2 A2, 3 B1, 4 B2, 5 C1, 6 C2.

## Les outils

Node 22, sans rien installer. Depuis la racine du dépôt :

```
node dictionnaire/outils/suivant.mjs --n 100      les prochains mots à écrire, par fréquence
node dictionnaire/outils/importer.mjs lot.json    vérifie un lot de fiches et les range (tout ou rien)
node dictionnaire/outils/construire.mjs           relie les fiches, réécrit index, racines et pages
node dictionnaire/outils/construire.mjs --verifier   échoue si une fiche est fausse ou un index périmé
```

Ajouter des mots : suivre `GUIDE-REDACTION.md`. On ne modifie jamais à la main `index.json`, `SOMMAIRE.md`,
`index/`, `racines/`, les `index.json` et `page.md` de `mots/`, ni le bloc `navigation` d'une fiche.

## Images

Chaque fiche qui s'y prête décrit son image (`image.sujet`). Aucune image n'est encore produite :
`index/images-a-produire.json` en tient la liste, avec le chemin où ranger chacune. Par dizaines de milliers, elles
devront être stockées hors du dépôt.

## Sources

La liste de fréquence `sources/fdosh_lemmes.tsv` est le *Frequency Dictionary of Spoken Hebrew* de Juan D. Pinto
(2018, licence MIT, `sources/LICENCE-FDOSH.txt`), tiré de sous-titres de films : elle range les verbes au passé,
regroupe les pronoms sous הוא, et contient du bruit, noté dans `sources/fdosh-ecartes.tsv`.
