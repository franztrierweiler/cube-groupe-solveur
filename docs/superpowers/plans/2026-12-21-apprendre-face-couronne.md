# Parcours « face avec couronne » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** à partir des deux photos, guider l'utilisateur pas à pas jusqu'à la face blanche avec couronne, par la méthode débutant (marguerite, croix, coins), en expliquant chaque cas.

**Architecture :** un solveur par règles pur (`src/first-layer.js`) produit une liste d'étapes nommées sur un état orienté blanc en bas ; un module de textes (`src/first-layer-text.js`) les explique ; `main.js` ajoute un mode « apprendre » qui réutilise prise de vue, analyse, dessin et voix. `cube.js` apprend les rotations du cube entier.

**Tech Stack :** JavaScript ES modules, sans build ni dépendance ; tests `node --test`.

**Spec :** `docs/superpowers/specs/2026-12-21-apprendre-face-couronne-design.md`

## Global Constraints

- Aucune dépendance nouvelle ; application statique.
- Textes en français ; vouvoiement, comme l'existant.
- Face blanche imposée ; prise en main : blanc en bas, jaune en haut.
- Seule suite de coin enseignée : `R U R' U'`.
- « Résoudre le reste du cube » : bouton désactivé, `🎄 Disponible à Noël`, même rendu que le menu (`.carre` / `.bientot` dans `css/app.css`).
- Longueur : moyenne 70 à 90 mouvements de faces, plafond 150 ; rotations comptées à part.

## Conventions du modèle (à lire avant toute tâche)

- Un état est une chaîne de 54 lettres, faces dans l'ordre U R F D L B, 9 facettes par face, ligne par ligne (`src/cube.js`). Indice du centre de la face `f` : `9·FACES.indexOf(f) + 4` (D : 31, F : 22).
- Dans tout ce parcours, une **lettre désigne une couleur** : celle du centre de cette face *sur la photo 1*. Après une rotation du cube entier, les centres changent de place ; la lettre ne change pas de sens. `analysis.faceName[lettre]` et `analysis.faceRgb[lettre]` restent donc valables, et `drawCube(ctx, state, M, { colors: faceRgb })` aussi.
- `white` = la lettre dont `faceName` vaut `'blanc'`.
- Repérage des pièces : `EDGE_FACELETS` / `CORNER_FACELETS` de `src/validate.js` (positions ; DF = `EDGE_FACELETS[5]`, DFR = `CORNER_FACELETS[4]`, UFR = `CORNER_FACELETS[0]`, UF = `EDGE_FACELETS[1]`, UR = `EDGE_FACELETS[0]`, FR = `EDGE_FACELETS[8]`).

## Review Focus

1. Cube déjà complètement résolu ou face blanche déjà faite : zéro mouvement, pas d'écran vide ni d'erreur ; message « déjà en place ». → test en tâche 4.
2. Croix déjà faite mais coins non : marguerite et croix sautées, les coins seuls sont guidés. → test en tâche 3.
3. Blanc photographié sur n'importe laquelle des 6 faces : l'orientation initiale le met en bas dans les 6 cas. → test en tâche 2.
4. Retour au menu ou nouvelles photos pendant le guide : voix et enchaînement automatique arrêtés, aucun ancien minuteur ne relance d'étape. → vérification manuelle en tâche 5.
5. Clavier (← → espace) actif uniquement sur l'écran de guide affiché, pas sur l'aperçu ni la fin. → vérification manuelle en tâche 5.

---

### Task 1 : rotations du cube entier

**Files :**
- Modify : `src/cube.js` (`parseMove`, `applyMove`, nouvelle table de rotations)
- Modify : `src/explain.js` (`describeMove`)
- Test : `tests/first-layer.test.js` (créé ici)

**Interfaces :**
- Produces : `applyMove(state, 'y' | "y'" | 'y2' | 'x' | … | 'z2')` ; `parseMove(token)` renvoie `{ face, turns }` avec `face ∈ U R F D L B x y z` ; `isRotation(token): boolean` exporté de `cube.js` ; `describeMove('y')` etc. renvoie `{ short, long }`.

`x`, `y`, `z` tournent le cube entier comme R, U, F respectivement (sens horaire vu depuis la face R, U, F). Construire la permutation comme `SOURCE`, mais sur toutes les facettes (pas seulement la couche `dot(pos, axis) === 1`). `invertMove`, `invertMoves`, `applyMoves` doivent fonctionner sans changement.

- [ ] **Step 1 : tests**

```js
test('rotations : y = U · (tranche du milieu) · D′, quatre y = identité', () => {
  const s = applyMoves(SOLVED, randomScramble(25, rng(11)));
  assert.equal(applyMoves(s, 'y y y y'), s);
  assert.equal(applyMoves(s, "y y'"), s);
  assert.equal(applyMoves(s, 'y2'), applyMoves(s, 'y y'));
  // Après y, la face avant montre ce qu'était la face droite.
  const r = applyMove(s, 'y');
  assert.equal(r.slice(18, 27), s.slice(9, 18));
});
test('rotations : x et z déplacent les centres', () => {
  assert.equal(applyMove(SOLVED, 'x')[4], 'F');   // le centre avant monte en haut
  assert.equal(applyMove(SOLVED, 'z')[4], 'L');   // le centre gauche monte en haut
  assert.ok(isRotation("y'") && !isRotation('U'));
});
test('describeMove : rotations', () => {
  assert.match(describeMove('y').long, /cube entier/);
  assert.match(describeMove('y').short, /face droite vient devant/i);
  assert.match(describeMove("y'").short, /face gauche vient devant/i);
  assert.match(describeMove('y2').short, /face arrière vient devant/i);
});
```

- [ ] **Step 2 :** `npm test` → les nouveaux tests échouent (« Mouvement inconnu »).
- [ ] **Step 3 :** implémenter dans `src/cube.js` et `src/explain.js`. Le test `r.slice(18,27) === s.slice(9,18)` fixe le sens de `y` : vérifier l'orientation des facettes de R vers F avec ce test, pas à l'œil.
- [ ] **Step 4 :** `npm test` → tout passe, y compris les tests existants.
- [ ] **Step 5 :** commit « Ajoute les rotations du cube entier ».

### Task 2 : orientation et contrôles d'avancement

**Files :**
- Create : `src/first-layer.js`
- Test : `tests/first-layer.test.js`

**Interfaces :**
- Consumes : rotations de la tâche 1.
- Produces, dans `src/first-layer.js` :
  - `orientWhiteDown(state, white): { state, rotation: string[] }` — essaie, dans l'ordre, les 24 combinaisons `[pre, post]` avec `pre ∈ ['', 'x', 'x2', "x'", 'z', "z'"]`, `post ∈ ['', 'y', 'y2', "y'"]`, et garde la première dont le centre D (indice 31) vaut `white`.
  - `daisyDone(state, white): boolean` — les 4 arêtes blanches en couche U, blanc vers le haut.
  - `crossDone(state, white): boolean` — centre D blanc, 4 arêtes D blanches vers le bas, chacune assortie au centre de sa face latérale.
  - `cornerSolved(state, white, i): boolean` — coin `CORNER_FACELETS[i]` (i ∈ 4..7) blanc en bas, ses deux autres facettes assorties aux centres voisins.
  - `whiteFaceDone(state, white): boolean` — `crossDone` et les 4 coins D résolus.

- [ ] **Step 1 : tests**

```js
test('orientWhiteDown : blanc en bas quelle que soit sa face de départ', () => {
  const s = applyMoves(SOLVED, randomScramble(25, rng(21)));
  for (const white of FACES) {
    const o = orientWhiteDown(s, white);
    assert.equal(o.state[31], white);
    assert.equal(applyMoves(s, o.rotation), o.state);
  }
});
test('contrôles : cube résolu, puis défait', () => {
  const o = orientWhiteDown(SOLVED, 'U').state;          // blanc = U sur la photo
  assert.ok(crossDone(o, 'U') && whiteFaceDone(o, 'U'));
  assert.ok(!daisyDone(o, 'U'));
  assert.ok(!whiteFaceDone(applyMove(o, 'R'), 'U'));
  assert.ok(crossDone(applyMove(o, 'U'), 'U'));          // U ne touche pas la croix du bas
  assert.ok(daisyDone(applyMoves(o, 'F2 R2 B2 L2'), 'U'));
});
```

- [ ] **Step 2 :** `npm test` → échec (module absent).
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** `npm test` → passe.
- [ ] **Step 5 :** commit « Ajoute l'orientation blanc en bas et les contrôles de la première couche ».

### Task 3 : marguerite et croix

**Files :**
- Modify : `src/first-layer.js`
- Test : `tests/first-layer.test.js`

**Interfaces :**
- Produces : `solveCross(state, white): { steps: Step[], state }` où

```js
// Step
{ etape: 'marguerite' | 'croix', piece: string[] | null, cas: string, moves: string[] }
```

`piece` liste les lettres de la pièce, blanc en premier (`['U', 'R']`). `state` en entrée est déjà orienté blanc en bas ; en sortie, la croix est faite.

Identifiants de cas (les textes viennent en tâche 4) : `croix-faite`, `petale-en-place`, `arete-haut-retournee`, `arete-milieu-blanc-devant`, `arete-milieu-blanc-droite`, `arete-bas-blanc-dessous`, `arete-bas-blanc-cote`, `petale-descendre`.

Algorithme (non déterminé par les tests) :

```
si crossDone : une étape { etape: 'croix', piece: null, cas: 'croix-faite', moves: [] } ; fin.
Marguerite, tant que !daisyDone, prendre une arête blanche hors marguerite (ordre fixe EDGE_FACELETS) :
  y* = rotation (aucune, y, y2, y') qui amène l'arête dans la colonne avant ou en FR, selon le cas.
  « libérer X » = tours de U (U, U', U2 ou rien) qui amènent en X une arête qui n'est pas un pétale.
  - en U, blanc sur le côté (arete-haut-retournee) : y* vers UF ; F ; libérer UR ; R
  - en tranche du milieu, blanc vers F en FR (arete-milieu-blanc-devant) : y* vers FR ; libérer UR ; R
  - en tranche du milieu, blanc vers R en FR (arete-milieu-blanc-droite) : y* vers FR ; libérer UF ; F'
  - en D, blanc vers le bas (arete-bas-blanc-dessous) : y* vers DF ; libérer UF ; F2
  - en D, blanc sur le côté (arete-bas-blanc-cote) : y* vers DF ; libérer UF ; F' ; libérer UR ; R
  Une arête en tranche du milieu au départ côté gauche est ramenée en FR par y*.
Croix, pour chaque pétale (ordre fixe des couleurs latérales) :
  y* qui met devant le centre de sa couleur latérale ; tours de U qui l'amènent en UF ; F2  (cas petale-descendre)
```

Chaque étape contient ses propres rotations et tours de U dans `moves`.

- [ ] **Step 1 : tests**

```js
test('croix : 2 000 mélanges, marguerite puis croix atteintes', () => {
  const r = rng(31);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const { state } = orientWhiteDown(applyMoves(SOLVED, randomScramble(25, r)), 'U');
    const { steps, state: end } = solveCross(state, 'U');
    let s = state;
    for (const st of steps) {
      s = applyMoves(s, st.moves);
      seen.add(st.cas);
      if (st.etape === 'marguerite' && st === steps.filter((x) => x.etape === 'marguerite').at(-1)) assert.ok(daisyDone(s, 'U'));
    }
    assert.equal(s, end);
    assert.ok(crossDone(end, 'U'));
  }
  for (const c of ['petale-en-place', 'arete-haut-retournee', 'arete-milieu-blanc-devant', 'arete-milieu-blanc-droite', 'arete-bas-blanc-dessous', 'arete-bas-blanc-cote', 'petale-descendre']) assert.ok(seen.has(c), c);
});
test('croix déjà faite : une seule étape, aucun mouvement', () => {
  // R U R' U' appliqué blanc en bas : ne touche pas la croix.
  const o = applyMoves(orientWhiteDown(SOLVED, 'U').state, "R U R' U'");
  const { steps } = solveCross(o, 'U');
  assert.deepEqual(steps.map((s) => [s.cas, s.moves.length]), [['croix-faite', 0]]);
});
```

`petale-en-place` : étape à zéro mouvement émise pour chaque arête déjà en marguerite au début de l'étape marguerite (et non quand la croix est faite). Ajuster les seeds du test s'il faut, pas l'assertion.

- [ ] **Step 2 :** `npm test` → échec.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** `npm test` → passe.
- [ ] **Step 5 :** commit « Ajoute la marguerite et la croix blanche ».

### Task 4 : coins, solveur complet et textes

**Files :**
- Modify : `src/first-layer.js`
- Create : `src/first-layer-text.js`
- Test : `tests/first-layer.test.js`

**Interfaces :**
- Consumes : `solveCross`, contrôles de la tâche 2.
- Produces :
  - `solveFirstLayer(state, white): { orientation: string[], start: string, steps: Step[], end: string, cornersDisplaced: number }` — `start` est l'état orienté (`orientWhiteDown`), `orientation` sa rotation, `cornersDisplaced` le nombre de coins résolus dans `start` qui ne le sont plus après la croix. `Step.etape` peut valoir `'coins'`.
  - dans `src/first-layer-text.js` : `ETAPES` (`{ marguerite, croix, coins }` → `{ titre, objectif }`), `caseText(cas): { cas, pourquoi }`, `pieceName(piece, faceName): string` (« arête blanc-rouge », « coin blanc-rouge-vert »), `holdingLearnText(frontName): string` (« Tenez le cube avec le centre blanc en bas, le centre jaune en haut et le centre <frontName> face à vous… »).

Cas des coins : `coin-en-place`, `coin-bas-mal-place` (dans une autre case du bas ou mal tourné ailleurs : y* vers DFR ; `R U R' U'` pour le remonter, puis traité comme en haut), `coin-haut` (y* qui met devant les centres de ses deux couleurs ; tours de U qui l'amènent en UFR ; répéter `R U R' U'` jusqu'à `cornerSolved`, au plus 5 fois), `coin-tourne-en-place` (déjà dans sa case, mal tourné : y* ; répéter `R U R' U'` jusqu'à résolution). Ordre des coins : ordre fixe des coins blancs.

- [ ] **Step 1 : tests**

```js
test('face complète : 2 000 mélanges, face blanche et couronne, longueur', () => {
  const r = rng(41);
  let total = 0, max = 0;
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const scrambled = applyMoves(SOLVED, randomScramble(25, r));
    const white = FACES[i % 6];
    const res = solveFirstLayer(scrambled, white);
    let s = res.start;
    let solvedCorners = 0;
    for (const st of res.steps) {
      s = applyMoves(s, st.moves);
      seen.add(st.cas);
      if (st.etape === 'coins') {
        assert.ok(crossDone(s, white));
        const now = [4, 5, 6, 7].filter((k) => cornerSolved(s, white, k)).length;
        assert.ok(now >= solvedCorners);      // un coin inséré n'est plus défait
        solvedCorners = now;
      }
    }
    assert.equal(s, res.end);
    assert.ok(whiteFaceDone(res.end, white));
    const n = res.steps.flatMap((st) => st.moves).filter((m) => !isRotation(m)).length;
    total += n; max = Math.max(max, n);
  }
  assert.ok(total / 2000 <= 90, `moyenne ${total / 2000}`);
  assert.ok(max <= 150, `max ${max}`);
  for (const c of ['coin-bas-mal-place', 'coin-haut', 'coin-tourne-en-place']) assert.ok(seen.has(c), c);
});
test('cube résolu : aucun mouvement, coins déjà en place', () => {
  const res = solveFirstLayer(SOLVED, 'U');
  assert.equal(res.steps.flatMap((s) => s.moves).length, 0);
  assert.ok(res.steps.some((s) => s.cas === 'coin-en-place'));
});
test('chaque cas a un texte', () => {
  for (const c of ['croix-faite', 'petale-en-place', 'arete-haut-retournee', 'arete-milieu-blanc-devant', 'arete-milieu-blanc-droite', 'arete-bas-blanc-dessous', 'arete-bas-blanc-cote', 'petale-descendre', 'coin-en-place', 'coin-bas-mal-place', 'coin-haut', 'coin-tourne-en-place']) {
    const t = caseText(c);
    assert.ok(t.cas.length > 10 && t.pourquoi.length > 10, c);
  }
  assert.equal(pieceName(['U', 'R', 'F'], { U: 'blanc', R: 'rouge', F: 'vert' }), 'coin blanc-rouge-vert');
});
```

Les textes `pourquoi` expliquent ce qui n'est pas défait : `R U R' U'` ne touche, dans la couche du bas, qu'à la case avant-droite ; F2 sur un pétale aligné le pose sans toucher aux autres arêtes de la croix.

- [ ] **Step 2 :** `npm test` → échec.
- [ ] **Step 3 :** implémenter. Si la moyenne dépasse 90, réduire d'abord les tours de U inutiles (choisir U' plutôt que U U U) avant de toucher à la méthode.
- [ ] **Step 4 :** `npm test` → passe ; noter la moyenne et le max obtenus dans le message de commit.
- [ ] **Step 5 :** commit « Ajoute les coins blancs et les textes de la méthode ».

### Task 5 : parcours à l'écran

**Files :**
- Modify : `index.html`, `src/main.js`, `css/app.css`

**Interfaces :**
- Consumes : `solveFirstLayer`, `ETAPES`, `caseText`, `pieceName`, `holdingLearnText`, `describeMove`, `isRotation`, `drawCube`, `VIEW_A`, `VIEW_B_HYPOTHESES[0].M`, `speak`.

Comportement :
- `app.mode` : `'apprendre'` ou `'resoudre'`. `btn-menu-apprendre` ouvre l'écran photo en mode `'apprendre'` (supprimer la section `ecran-apprendre` « en préparation »). `?simulation` reste en mode `'resoudre'` ; `?apprendre` ouvre le mode `'apprendre'` sur un cube simulé.
- `runAnalysis` : en mode `'apprendre'`, après une analyse valide, ne pas appeler Kociemba ; calculer `solveFirstLayer(res.state, white)` et afficher le bouton « Voir la méthode ». Si aucune lettre n'a `faceName === 'blanc'`, message d'erreur dans `analyse-erreurs`.
- Écran `ecran-apercu` : prise en main (`holdingLearnText`, couleur du centre F de `start`) ; vue de `start` (`VIEW_A`) ; les 3 étapes avec titre, objectif, nombre de mouvements de faces ; si `cornersDisplaced > 0`, « N coin(s) déjà en place seront déplacés par la croix, puis remis à l'étape des coins » ; si aucun mouvement, « La face blanche est déjà faite » et pas de bouton « Commencer ».
- Écran guide : réutiliser `ecran-guide` en le généralisant (`renderStep` lit une liste aplatie `{ step, move, indexInStep }`). En tête : `ETAPES[etape].titre — pieceName(...)`, « k sur 4 ». Au premier mouvement de chaque étape, encadré « Cas : … / Pourquoi : … » ; il est aussi prononcé. Les étapes à zéro mouvement sont annoncées sur un écran de guide qui dit « déjà en place ». Rotation : pas de face surlignée ; description `describeMove`. Les deux vues suivent l'état courant.
- Écran `ecran-fin-apprendre` : vue de `end`, rappel des 3 étapes et de `R U R' U'`, bouton « Résoudre le reste du cube » désactivé avec `<span class="bientot"><span aria-hidden="true">🎄</span> Disponible à Noël</span>` (classes réutilisées du menu), bouton « Retour au menu » (`.btn-menu`).
- `openMenu` arrête aussi la voix et le minuteur d'enchaînement.

- [ ] **Step 1 :** implémenter.
- [ ] **Step 2 :** `npm test` → passe ; `node --check src/main.js`.
- [ ] **Step 3 :** `npm start`, ouvrir `http://localhost:8080/?apprendre` ; parcourir aperçu → guide jusqu'à la fin avec Suivant ; vérifier visuellement sur les deux vues que la face blanche et la couronne sont faites à la fin ; vérifier les points 4 et 5 de Review Focus ; vérifier que `?simulation` donne toujours la solution Kociemba.
- [ ] **Step 4 :** mettre à jour `README.md` (parcours d'apprentissage, `?apprendre`, résolution complète désactivée dans le menu).
- [ ] **Step 5 :** commit « Ajoute le parcours d'apprentissage de la face avec couronne ».
