# Conception : apprendre à résoudre une face, avec couronne

Date : 2026-12-21. Statut : validée.

## Intention

Le second choix du menu, « Apprendre à résoudre une face, avec couronne », enseigne une méthode. L'utilisateur photographie son cube mélangé (même prise de vue que « Résoudre un cube entier »). L'application le guide pas à pas jusqu'à la face blanche complète, avec sa couronne : la rangée latérale de chaque face voisine est de la couleur de son centre.

Le but est que l'utilisateur retienne la méthode. Chaque étape dit ce qu'on cherche, comment reconnaître la situation et quelle suite de mouvements la règle, toujours la même pour un même cas.

## Objectifs

- Solution personnalisée, calculée sur l'état photographié, découpée en étapes nommées.
- Méthode débutant classique, face blanche :
  1. **Marguerite** : les 4 arêtes blanches autour du centre jaune, face blanche des arêtes vers le haut.
  2. **Croix blanche** : chaque arête de la marguerite est alignée sur le centre de sa couleur, puis descendue par un demi-tour de la face (F2, R2…).
  3. **Coins blancs** : chaque coin est placé au-dessus de son emplacement, puis inséré par répétition de `R U R' U'`.
- Peu de suites à retenir : `R U R' U'` sert à toutes les insertions et à sortir un coin mal placé de la couche du bas.
- Pour chaque étape : titre, objectif, cas reconnu, raison de la suite de mouvements, puis les mouvements un par un, avec la voix et la face à tourner surlignée, comme le guide actuel.
- Les pièces déjà en place sont sautées, avec un message qui le dit. Si la croix blanche est déjà complète et alignée, la marguerite et la croix sont sautées ; sinon la marguerite est construite avec ses 4 pétales, même si une arête était déjà bien placée en bas (choix de conception : une seule façon de faire à apprendre).

## Non-objectifs

- Résolution complète par couches (2ᵉ couche, dernière couche) : V2 prévue par `docs/besoin.md`.
- Mode d'entraînement sans photo, quiz, animation 3D, détection des mouvements par la caméra.
- Choix de la couleur de la face : blanc imposé.

## Anti-objectifs

- Une suite de mouvements correcte mais sans structure reconnaissable : l'utilisateur n'apprendrait rien.
- Une étape qui défait une pièce déjà rangée sans le dire. La marguerite et la croix peuvent déplacer des coins blancs déjà en place : le guide l'annonce (« ce coin sera remis à l'étape des coins »).

## Contraintes

- Application statique, JavaScript, sans dépendance nouvelle ; tests `node --test`.
- Réutiliser : prise de vue et analyse (`analysis.js`), validation, dessin (`drawCube`), voix (`speech.js`), descriptions des mouvements (`explain.js`).
- Les mouvements sont relatifs à l'orientation de prise en main. Les rotations du cube entier ne sont pas gérées aujourd'hui (`cube.js` ne connaît que U, R, F, D, L, B).

## Approches considérées

1. **Solveur par règles écrit dans le projet** (retenue par l'utilisateur). Chaque étape correspond à un cas nommé et à une suite fixe ; c'est la condition de l'apprentissage. Coût : écrire la vingtaine de cas et les tester sur des milliers de mélanges.
2. Recherche de la plus courte suite par pièce : solutions courtes mais toutes différentes, sans schéma à retenir.
3. Bibliothèque externe de méthode débutant : dépendance nouvelle, découpage et explications hors de notre contrôle.

## Décisions de conception

Décidé avec l'utilisateur : approche 1, face blanche, solution calculée à partir des deux photos, guidage pas à pas.

Rotations du cube entier validées par l'utilisateur. Autres choix de conception :

- **Marguerite plutôt que croix directe.** Ses cas sont moins nombreux et plus simples à reconnaître ; c'est la méthode la plus enseignée aux débutants. La croix directe donne moins de mouvements mais demande plus de cas.
- **Prise en main** : jaune en haut, blanc en bas pendant toute la méthode. La première étape indique la couleur du centre à mettre devant.
- **Rotations du cube entier** (`y`, `y'`, `y2`) pour amener la pièce traitée devant ou devant à droite, comme dans les méthodes enseignées. Elles sont annoncées comme une étape à part (« tournez le cube entier d'un quart de tour vers la gauche, sans tourner de face ») et l'orientation affichée suit. `cube.js` apprend ces rotations.
- **Recalage initial** : l'état photographié est réorienté par calcul (rotation du cube entier) pour que le blanc soit en bas, puis le solveur travaille dans ce repère.
- **Vues affichées** : les deux vues du guide (sommet haut-avant-droite, sommet opposé) sont calculées dans le repère de la prise en main, et suivent les rotations. Elles ne reprennent pas l'orientation des photos.
- **« Résoudre le reste du cube »** : l'utilisateur garde l'orientation atteinte à la fin (jaune en haut). L'écran de solution Kociemba est généralisé : son texte de prise en main et sa vue prennent l'orientation en paramètre, au lieu de supposer celle de la photo 1.

## Parcours à l'écran

Menu → photos (écran existant) → contrôle des photos (existant, sans appel à Kociemba) → aperçu de la méthode → guide.

- **Aperçu** : les 3 étapes, avec pour chacune son objectif et le nombre de mouvements calculés ; le cube photographié tel qu'il faut le tenir ; bouton « Commencer ».
- **Guide** : en tête, l'étape et la pièce traitée (« Croix blanche — arête blanc-rouge, 2 sur 4 ») ; un encadré « Cas : … / Pourquoi : … » au début de chaque pièce ; puis les mouvements un par un comme le guide actuel (notation, description, voix, face surlignée, précédent/suivant, enchaînement automatique, clavier).
- **Fin** : le cube montré face blanche et couronne faites, rappel des 3 étapes et de la suite `R U R' U'` ; boutons « Résoudre le reste du cube » (ouvre la solution Kociemba sur l'état atteint) et « Retour au menu ».

```
┌──────────────────────────────────────┐
│ Coins blancs — coin blanc-rouge-vert  │
│ 3 sur 4                               │
│ Cas : le coin est en haut, blanc vers │
│ la droite. Pourquoi : R U R' U' le    │
│ tourne sur lui-même sans toucher à la │
│ croix ; on répète jusqu'à ce qu'il    │
│ soit en place.                        │
│              R'                       │
│ Face droite, quart de tour antihoraire│
│ [cube vue A]  [cube vue B]            │
│ ◀ Précédent   Répéter   Suivant ▶     │
└──────────────────────────────────────┘
```

## Modèle de la solution

Le solveur renvoie une liste d'étapes :

```js
{
  etape: 'marguerite' | 'croix' | 'coins',
  piece: 'arête blanc-rouge',      // ou null pour une rotation du cube
  cas: 'identifiant du cas',        // ex. 'arete-couronne-milieu'
  texte: { cas: '…', pourquoi: '…' },
  moves: ['y', 'U', "R'", …],
}
```

Les textes des cas sont regroupés dans un module dédié, comme `explain.js`.

## Vérification

- Sur au moins 2 000 mélanges reproductibles : après application de toute la solution, la face blanche est complète et la couronne correcte ; la marguerite et la croix sont atteintes à la fin de leurs étapes ; à l'étape des coins, un coin inséré n'est plus déplacé et la croix reste en place.
- Chaque cas du solveur est atteint au moins une fois dans les tests.
- Longueur : 30 à 70 mouvements en moyenne ; plafond testé de 120 mouvements de faces, rotations du cube entier comptées à part (choix de conception).
- Cube déjà résolu ou face déjà faite : zéro mouvement, message adapté.
- Simulation (`?simulation`) utilisable aussi pour ce parcours.

## Laissé au constructeur

- Liste exacte des cas et de leurs suites, dans le cadre ci-dessus.
- Découpage en modules, nommage, mise en page fine.
- Réutilisation du guide existant (généralisation de `renderStep`) ou écran dédié.
