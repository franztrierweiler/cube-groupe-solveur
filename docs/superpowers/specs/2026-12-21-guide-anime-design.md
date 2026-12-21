# Conception : guide animé et explications mouvement par mouvement

Date : 2026-12-21. Statut : validée.

## Intention

L'utilisateur juge les explications du parcours « face avec couronne » incompréhensibles. Causes relevées :

1. Le texte du cas décrit la pièce après la rotation du cube, mais s'affiche avant.
2. La pièce dont on parle n'est pas montrée sur le cube.
3. Un paragraphe décrit d'un bloc trois ou quatre mouvements, puis disparaît.
4. Notation (F, U, R′, F2) et jargon (« couche du milieu », « place en haut à droite ») dans les phrases.

Il demande en plus que le cube soit animé à chaque mouvement.

## Objectifs

- Chaque mouvement du guide d'apprentissage a sa propre phrase, en mots simples, qui dit ce qu'il fait à la pièce suivie.
- La situation de la pièce est décrite quand le cube affiché la montre ainsi.
- La pièce suivie est entourée sur les deux vues, d'une couleur distincte de la face à tourner.
- Chaque mouvement est animé : la couche tourne ; pour `y`, tout le cube pivote.
- La notation reste affichée en grand, mais n'apparaît plus dans les phrases.

## Non-objectifs

- Rotation du cube à la souris, éclairage, perspective.
- Animation des écrans d'analyse et de prise de vue.
- Changement de la méthode ou du solveur (mêmes mouvements).

## Contraintes

- Aucune dépendance nouvelle ; canvas 2D.
- Mêmes deux vues qu'aujourd'hui (`VIEW_A`, `VIEW_B_HYPOTHESES[0].M`), même projection isométrique (`project` de `geometry.js`), même rendu « autocollants sur corps noir ».
- Animation de 0,6 s ; désactivée si `prefers-reduced-motion: reduce`.

## Approches considérées

1. **Moteur 3D minimal en canvas, écrit dans le projet** (retenue par l'utilisateur) : chaque petit cube est un volume de 6 faces, tourné puis projeté et peint du plus loin au plus proche. Aucune dépendance, un seul moteur de dessin, entourages maîtrisés.
2. Three.js : rendu plus riche, mais dépendance lourde et inutile pour deux vues fixes.
3. CSS 3D : animation fluide, mais un second moteur de dessin à maintenir à côté du canvas.

## Conception

### Dessin animé (`src/render3d.js`)

- `drawCube3D(ctx, state, M, { colors, highlightFace, highlightStickers, turn })` : dessine le cube ; `turn = { move, angle }` tourne de `angle` radians la couche de `move` (ou tout le cube pour `x`, `y`, `z`), à partir de `state` pris avant le mouvement.
- Corps des petits cubes en noir, autocollants légèrement en retrait, peinture par profondeur décroissante.
- À `angle = 0`, le rendu correspond case pour case à `drawCube` actuel.
- `animateMove(ctx, …)` : `requestAnimationFrame` sur 0,6 s, courbe d'accélération douce, puis dessin de l'état après le mouvement. Une nouvelle animation annule la précédente.
- Le guide (apprentissage et solution Kociemba), l'aperçu et l'écran de fin utilisent ce moteur. `drawCube` reste pour les photos simulées et l'analyse.

### Explications

- Le solveur ajoute à chaque étape un tableau `roles`, de même longueur que `moves`. Un rôle dit à quoi sert le mouvement : `amener` (rotation qui amène la pièce devant), `liberer` (tour du haut qui écarte un pétale), `basculer`, `monter`, `aligner`, `poser`, `placer`, `sortir`, `inserer`.
- Chaque rôle a une phrase courte, avec le nom de la pièce : « Tournez tout le cube pour amener l'arête blanc-bleu devant vous. », « La face droite remonte l'arête, blanc vers le haut. »
- Le cas (« Situation ») s'affiche au premier mouvement qui suit la rotation d'amenée, dans des termes qui correspondent au cube affiché ; sans rotation, au premier mouvement. Pour les répétitions de `R U R′ U′`, le guide indique « répétition 2 » et ce qu'on attend : le blanc vers le bas.
- La phrase du rôle est affichée et dite ; la description technique du mouvement (« face droite, quart de tour horaire ») reste en dessous, plus discrète.

### Pièce suivie

- À chaque écran, le guide retrouve les facettes de la pièce par ses couleurs dans l'état affiché et les entoure (jaune vif) ; la face à tourner reste entourée en rose.

## Vérification

- Tests : `roles` a la longueur de `moves` sur 2 000 mélanges ; chaque rôle a une phrase ; aucune phrase ne contient de notation (`/\b[URFDLB][2′']?\b/`).
- Tests du moteur : à angle 0, la couleur visible au centre de chaque case égale celle de `drawCube` ; après un quart de tour animé complet, l'image égale celle de l'état suivant.
- Contrôle visuel dans Edge headless : captures à mi-animation d'un `R` et d'un `y`.

## Laissé au constructeur

- Courbe d'accélération exacte, épaisseur des entourages.
- Formulation fine des phrases, dans le cadre ci-dessus.
