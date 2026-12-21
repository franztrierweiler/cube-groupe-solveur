# Guide animé — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** animer le cube à chaque mouvement du guide et remplacer les explications par une phrase simple par mouvement, avec la pièce suivie entourée.

**Architecture :** un moteur 3D minimal en canvas (`src/render3d.js`) produit des quadrilatères projetés et triés, que le guide peint et anime ; le solveur annote chaque mouvement d'un rôle (`roles`), que `src/first-layer-text.js` traduit en phrase ; `main.js` assemble.

**Tech Stack :** JavaScript ES modules, canvas 2D, `node --test` ; aucune dépendance.

**Spec :** `docs/superpowers/specs/2026-12-21-guide-anime-design.md`

## Global Constraints

- Aucune dépendance nouvelle ; canvas 2D.
- Mêmes vues (`VIEW_A`, `VIEW_B_HYPOTHESES[0].M`) et même projection (`project` de `src/geometry.js`) qu'aujourd'hui.
- Animation de 600 ms ; aucune animation si `matchMedia('(prefers-reduced-motion: reduce)').matches`.
- Pièce suivie entourée en jaune vif (`#ffd400`), face à tourner en rose (`#ff2d95`, comme aujourd'hui).
- Aucune notation (R, U′, F2…) dans les phrases du guide d'apprentissage ; la notation reste en grand.
- Français, vouvoiement.

## Conventions

- Coordonnées du cube : x vers R, y vers U, z vers F ; petits cubes en `{-1,0,1}³` ; facette d'une face de normale `n` d'un petit cube `p` : `stickerAt(p, n)` (`src/cube.js`).
- Une vue `M` envoie un point du cube en coordonnées de vue par `v = M·p` (`slotToSticker` utilise la transposée pour l'inverse) ; l'appareil regarde le sommet `(1,1,1)` : un point est d'autant plus proche que `v·(1,1,1)` est grand.
- Quart de tour horaire autour de l'axe `a`, vu depuis son extrémité : `rotateClockwise` de `cube.js` (`v' = a(a·v) − a×v`). Pour l'animation, l'angle va de 0 à `turns × 90°` dans ce sens (`turns` = 1, 2, 3 selon `parseMove`).

## Review Focus

1. Mouvements enchaînés vite (Suivant pressé pendant une animation) : l'animation en cours s'arrête, l'écran montre l'état juste. → `animateMove` renvoie une fonction d'annulation ; vérification manuelle en tâche 4.
2. Précédent : pas d'animation à rebours, l'état de l'étape s'affiche directement. → tâche 4.
3. Rotation `y2` et quart de tour inverse (`U'`) : sens de l'animation juste. → test d'image finale en tâche 1 pour `U'`, `F2`, `y2`.
4. Pièce suivie qui change de place pendant un mouvement : l'entourage suit la pièce à l'écran suivant. → tâche 4.
5. Guide de solution Kociemba : toujours fonctionnel, animé lui aussi, sans pièce suivie. → tâche 4.

---

### Task 1 : moteur 3D minimal

**Files :**
- Create : `src/render3d.js`
- Test : `tests/render3d.test.js`

**Interfaces :**
- Produces :
  - `cubeQuads(state, M, { size, turn = null }): Quad[]`, triés du plus loin au plus proche, avec `Quad = { points: [x, y][], fill: 'body' | lettre, sticker: number | null }`. `turn = { move: string, angle: number }` : rotation de `angle` radians (dans le sens de `move`) de la couche concernée ; `x`, `y`, `z` font tourner les 26 petits cubes.
  - `drawCube3D(ctx, state, M, { colors, turn = null, highlightFace = null, highlightStickers = [] })` : peint les quads (corps `#141414`, autocollants `colors[lettre]`), puis entoure en `#ff2d95` les autocollants de la couche `highlightFace` (positions avant rotation) et en `#ffd400` les autocollants dont `sticker` est dans `highlightStickers`.
  - `animateMove(views, state, move, opts, onDone): () => void` — `views = [{ ctx, M }]`, `opts` = options de `drawCube3D` ; anime de 0 à l'angle total en 600 ms (courbe douce au choix), puis peint `applyMove(state, move)` et appelle `onDone`. Renvoie l'annulation. Sans animation (mouvement réduit), peint directement l'état final.

Construction : 26 petits cubes (le centre exclu) ; pour chacun, 6 faces corps (carré de côté 1 centré en `p + n/2`) et, pour chaque face extérieure (`dot(p, n) === 1`), un autocollant (carré de demi-côté 0,44, centré en `p + 0.501·n`). Rotation de la couche, puis vue `M`, puis `project(v, size)`. Élimination des faces tournées vers l'arrière (`dot(M·n', (1,1,1)) <= 0`), tri par `dot(M·centre, (1,1,1))` croissant.

- [ ] **Step 1 : tests**

```js
// Couleur peinte au point (px, py) : dernier quad (le plus proche) qui le contient.
function colorAt(quads, [px, py]) { /* point dans polygone convexe */ }

test('angle 0 : chaque case montre la même facette que drawCube', () => {
  const s = applyMoves(SOLVED, randomScramble(25, rng(51)));
  for (const { M } of [{ M: VIEW_A }, ...VIEW_B_HYPOTHESES]) {
    const quads = cubeQuads(s, M, { size: 300 });
    for (let j = 0; j < 27; j++) assert.equal(colorAt(quads, slotCenter(j, 300)), s[slotToSticker(M, j)], `case ${j}`);
  }
});
test('angle complet : image égale à celle de l’état suivant', () => {
  const s = applyMoves(SOLVED, randomScramble(25, rng(52)));
  for (const move of ['R', "U'", 'F2', 'y', 'y2', "x'"]) {
    const { turns } = parseMove(move);
    const quads = cubeQuads(s, VIEW_A, { size: 300, turn: { move, angle: (turns * Math.PI) / 2 } });
    const after = applyMove(s, move);
    for (let j = 0; j < 27; j++) assert.equal(colorAt(quads, slotCenter(j, 300)), after[slotToSticker(VIEW_A, j)], `${move} case ${j}`);
  }
});
test('mi-tour : la couche tournée laisse voir des corps noirs', () => {
  const quads = cubeQuads(SOLVED, VIEW_A, { size: 300, turn: { move: 'R', angle: Math.PI / 4 } });
  assert.ok(quads.some((q) => q.fill === 'body'));
});
```

Le sens de rotation est fixé par le deuxième test : le vérifier par ce test, pas à l'œil.

- [ ] **Step 2 :** `node --test tests/render3d.test.js` → échec (module absent).
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** `npm test` → tout passe.
- [ ] **Step 5 :** commit « Ajoute le moteur de dessin 3D animé ».

### Task 2 : rôle de chaque mouvement

**Files :**
- Modify : `src/first-layer.js`
- Test : `tests/first-layer.test.js`

**Interfaces :**
- Produces : chaque `Step` porte `roles: string[]`, de même longueur que `moves`. Rôles : `amener`, `liberer`, `basculer`, `monter`, `aligner`, `poser`, `placer`, `sortir`, `inserer`.

| Cas | Rôles, dans l'ordre des mouvements |
|---|---|
| `arete-haut-retournee` | `amener`?, `basculer` (F), `liberer`?, `monter` (R) |
| `arete-milieu-blanc-devant`, `arete-milieu-blanc-droite`, `arete-bas-blanc-dessous` | `amener`?, `liberer`?, `monter` |
| `arete-bas-blanc-cote` | `amener`?, `liberer`?, `basculer` (F′), `liberer`?, `monter` (R) |
| `petale-descendre` | `amener`?, `aligner`?, `poser` (F2) |
| `coin-bas-mal-place` | `amener`?, `sortir` ×4 |
| `coin-haut` | `amener`?, `placer`?, `inserer` ×4k |
| `coin-tourne-en-place` | `amener`?, `inserer` ×4k |
| cas sans mouvement | `[]` |

`?` : présent seulement si le mouvement correspondant existe (rotation ou tour du haut non vide). Toute rotation `y` a le rôle `amener` ; construire `roles` au même endroit que `moves`, pour qu'ils ne divergent pas.

- [ ] **Step 1 : tests** — dans la boucle des 2 000 mélanges existante : `assert.equal(st.roles.length, st.moves.length)` ; chaque mouvement de rôle `amener` est une rotation (`isRotation`) et réciproquement ; `inserer` et `sortir` portent les mouvements `R`, `U`, `R'`, `U'` dans cet ordre cyclique ; `poser` est toujours `F2`.
- [ ] **Step 2 :** `node --test tests/first-layer.test.js` → échec.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** `npm test` → tout passe.
- [ ] **Step 5 :** commit « Annote chaque mouvement de la méthode de son rôle ».

### Task 3 : phrases des rôles et situations

**Files :**
- Modify : `src/first-layer-text.js`
- Test : `tests/first-layer.test.js`

**Interfaces :**
- Produces :
  - `roleText(role, { etape, pieceName, colorName, indexInFormula, repetition }): string` — une phrase courte. `pieceName` (« l'arête blanc-bleu »), `colorName` (couleur du centre visé pour `aligner`/`amener` en croix), `indexInFormula` (0 à 3) et `repetition` (1, 2…) pour `sortir`/`inserer`.
  - `caseText(cas)` garde sa forme `{ cas, pourquoi }`, mais ses textes sont réécrits pour décrire la pièce **telle qu'elle apparaît après la rotation d'amenée**, sans notation ni jargon (« rangée du milieu », pas « couche du milieu » ; « la place au-dessus de la pièce », pas « la place en haut à droite »).

Exemples de ton (à adapter) :
- `amener` : « Tournez tout le cube, sans tourner de face, pour amener l'arête blanc-bleu devant vous. » (coins : « …devant vous, à droite. » ; croix : « …pour avoir le centre rouge devant vous. »)
- `liberer` : « Tournez le haut pour écarter le pétale qui occupe la place où l'arête va monter. »
- `basculer` : « La face avant fait passer l'arête dans la rangée du milieu, à droite ; le blanc reste face à vous. »
- `monter` : « Cette face remonte l'arête en haut, blanc vers le haut : un pétale de plus. »
- `aligner` : « Tournez le haut jusqu'à ce que l'arête soit au-dessus du centre rouge. »
- `poser` : « Un demi-tour de la face avant descend l'arête sous son centre : un bras de la croix. »
- `placer` : « Tournez le haut pour mettre le coin juste au-dessus de sa case, devant à droite. »
- `sortir` / `inserer` : une phrase par position dans la formule (droite monte / haut tourne / droite redescend / haut revient), avec, au premier mouvement de chaque répétition, « Répétition 2 : on recommence jusqu'à ce que le blanc soit en bas. »

- [ ] **Step 1 : tests**

```js
const NOTATION = /(^|[\s(«])[URFDLBxyz](2|'|′)?(?=[\s.,;:)»]|$)/;
test('phrases des rôles : présentes, sans notation', () => {
  const ctx = { etape: 'coins', pieceName: 'le coin blanc-rouge-vert', colorName: 'rouge', indexInFormula: 0, repetition: 1 };
  for (const role of ['amener', 'liberer', 'basculer', 'monter', 'aligner', 'poser', 'placer', 'sortir', 'inserer']) {
    for (const etape of ['marguerite', 'croix', 'coins']) {
      for (let i = 0; i < 4; i++) {
        const t = roleText(role, { ...ctx, etape, indexInFormula: i, repetition: 2 });
        assert.ok(t.length > 15, role);
        assert.doesNotMatch(t, NOTATION, `${role} : ${t}`);
      }
    }
  }
});
test('cas : sans notation', () => {
  for (const c of [/* les 12 identifiants */]) {
    const { cas, pourquoi } = caseText(c);
    assert.doesNotMatch(cas, NOTATION, c);
    assert.doesNotMatch(pourquoi, NOTATION, c);
  }
});
```

La formule `R U R′ U′` peut être nommée « la formule des coins » et écrite en notation **une seule fois** dans l'objectif de l'étape (`ETAPES.coins`), hors guide pas à pas ; le test ne porte pas sur `ETAPES`.

- [ ] **Step 2 :** `node --test tests/first-layer.test.js` → échec.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** `npm test` → tout passe.
- [ ] **Step 5 :** commit « Réécrit les explications : une phrase simple par mouvement ».

### Task 4 : guide animé

**Files :**
- Modify : `src/main.js`, `index.html`, `css/app.css`

**Interfaces :**
- Consumes : `drawCube3D`, `animateMove`, `cubeQuads` (tâche 1) ; `Step.roles` (tâche 2) ; `roleText`, `caseText`, `pieceName` (tâche 3) ; `CORNER_FACELETS`, `EDGE_FACELETS` (`src/validate.js`) pour retrouver la pièce par ses couleurs.

Comportement :
- Tous les dessins de cube du guide (apprentissage et solution), de l'aperçu, de l'écran de fin et de la vue de prise en main de la solution passent par `drawCube3D`. `drawCube` reste pour l'analyse et les photos simulées.
- Écran d'un mouvement : la notation en grand ; en dessous, la phrase du rôle (`roleText`), en texte principal et dite par la voix ; puis la description technique (`describeMove(move).long`) en plus petit, non dite. Guide de solution Kociemba : inchangé dans ses textes.
- Encadré « Situation » (titre remplacé, plus de « Cas / Pourquoi ») : affiché et dit au premier mouvement qui n'est pas `amener` ; s'il n'y en a pas, au premier mouvement. Le texte « pourquoi » s'affiche sous la situation, non dit.
- Pièce suivie : à chaque écran, retrouver dans l'état affiché les facettes de la pièce (`step.piece`, ensemble de lettres) et les passer à `highlightStickers`. Pas de pièce suivie pour la solution Kociemba ni pour la prise en main.
- Animation : l'écran d'un mouvement montre le mouvement **à faire**. L'animation part de l'état avant le mouvement, joue le mouvement, marque une pause d'une seconde sur l'état après, revient à l'état avant et recommence, en boucle, tant que l'écran est affiché. Répéter relance la boucle depuis le début. Mouvement réduit : pas de boucle, image fixe de l'état avant, face entourée.
- Toute navigation (Suivant, Précédent, quitter le guide, menu) annule l'animation en cours.
- Légende des entourages sous les vues : « Rose : face à tourner · Jaune : pièce suivie ».

- [ ] **Step 1 :** implémenter.
- [ ] **Step 2 :** `npm test` → passe ; `node --check src/main.js`.
- [ ] **Step 3 :** commit « Anime le guide et affiche les explications mouvement par mouvement ».
- [ ] **Step 4 (contrôleur) :** Edge headless sur `/?apprendre` : captures à mi-animation d'un `R` et d'un `y`, d'un écran avec encadré « Situation », de l'écran de fin ; `/?simulation` : guide de solution animé ; console sans erreur.
