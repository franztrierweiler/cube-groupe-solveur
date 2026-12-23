import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SOLVED, FACES, applyMove, applyMoves, randomScramble, isRotation } from '../src/cube.js';
import { describeMove } from '../src/explain.js';
import { orientWhiteDown, daisyDone, crossDone, cornerSolved, whiteFaceDone, solveCross, solveFirstLayer } from '../src/first-layer.js';
import { caseText, pieceName, roleText } from '../src/first-layer-text.js';

// Générateur pseudo-aléatoire reproductible.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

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

test('orientWhiteDown : blanc en bas quelle que soit sa face de départ', () => {
  const s = applyMoves(SOLVED, randomScramble(25, rng(21)));
  for (const white of FACES) {
    const o = orientWhiteDown(s, white);
    assert.equal(o.state[31], white);
    assert.equal(applyMoves(s, o.rotation), o.state);
  }
});
test('contrôles : cube résolu, puis défait', () => {
  const o = orientWhiteDown(SOLVED, 'U').state; // blanc = U sur la photo
  assert.ok(crossDone(o, 'U') && whiteFaceDone(o, 'U'));
  assert.ok(!daisyDone(o, 'U'));
  assert.ok(!whiteFaceDone(applyMove(o, 'R'), 'U'));
  assert.ok(crossDone(applyMove(o, 'U'), 'U')); // U ne touche pas la croix du bas
  assert.ok(daisyDone(applyMoves(o, 'F2 R2 B2 L2'), 'U'));
});
test('crossDone ne dépend pas de la rotation y', () => {
  const o = orientWhiteDown(SOLVED, 'U').state;
  assert.ok(crossDone(applyMove(o, 'y'), 'U'));
  assert.ok(crossDone(applyMove(o, 'y2'), 'U'));
});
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
      assert.equal(st.roles.length, st.moves.length, st.cas);
      const cycle = [];
      st.moves.forEach((m, k) => {
        const role = st.roles[k];
        assert.equal(role === 'amener', isRotation(m), `${st.cas} ${m} ${role}`);
        if (role === 'poser') assert.equal(m, 'F2');
        if (role === 'inserer' || role === 'sortir') cycle.push(m);
      });
      cycle.forEach((m, k) => assert.equal(m, ["R", "U", "R'", "U'"][k % 4], st.cas));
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
test('coin-haut : y, tours de U, puis 1 à 5 fois R U R\' U\'', () => {
  const r = rng(41);
  for (let i = 0; i < 2000; i++) {
    const res = solveFirstLayer(applyMoves(SOLVED, randomScramble(25, r)), FACES[i % 6]);
    for (const st of res.steps.filter((x) => x.cas === 'coin-haut')) {
      const rest = [...st.moves];
      if (rest.length && isRotation(rest[0])) rest.shift();
      while (rest.length && /^U/.test(rest[0])) rest.shift();
      const reps = rest.length / 4;
      assert.ok(Number.isInteger(reps) && reps >= 1 && reps <= 5, st.moves.join(' '));
      assert.equal(rest.join(' '), Array(reps).fill("R U R' U'").join(' '));
    }
  }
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

const CASES = ['croix-faite', 'petale-en-place', 'arete-haut-retournee', 'arete-milieu-blanc-devant', 'arete-milieu-blanc-droite', 'arete-bas-blanc-dessous', 'arete-bas-blanc-cote', 'petale-descendre', 'coin-en-place', 'coin-bas-mal-place', 'coin-haut', 'coin-tourne-en-place'];
const ROLES = ['amener', 'liberer', 'basculer', 'monter', 'aligner', 'poser', 'placer', 'sortir', 'inserer'];
const NOTATION = /(^|[\s(«])[URFDLB](2|'|′)?(?=[\s.,;:)»]|$)/;
test('phrases des rôles : présentes, sans notation', () => {
  const ctx = { etape: 'coins', pieceName: 'le coin blanc-rouge-vert', colorName: 'rouge', indexInFormula: 0, repetition: 1 };
  for (const role of ROLES) {
    for (const etape of ['marguerite', 'croix', 'coins']) {
      for (let i = 0; i < 4; i++) {
        for (const cas of [undefined, ...CASES]) {
          const t = roleText(role, { ...ctx, etape, cas, indexInFormula: i, repetition: 2 });
          assert.ok(t.length > 15, role);
          assert.doesNotMatch(t, NOTATION, `${role} : ${t}`);
          assert.doesNotMatch(t, /undefined|null/, `${role} : ${t}`);
        }
      }
    }
  }
});
test('phrases des rôles : nom de la pièce, couleur, répétition', () => {
  const ctx = { etape: 'croix', pieceName: 'l’arête blanc-bleu', colorName: 'bleu', indexInFormula: 0, repetition: 1 };
  assert.match(roleText('aligner', ctx), /l’arête blanc-bleu.* du centre bleu/);
  assert.match(roleText('aligner', { ...ctx, colorName: undefined }), / du centre de sa couleur/);
  assert.match(roleText('amener', ctx), /centre bleu/);
  assert.match(roleText('amener', { ...ctx, etape: 'marguerite' }), /l’arête blanc-bleu/);
  const coin = { etape: 'coins', pieceName: 'le coin blanc-rouge-vert', indexInFormula: 0 };
  assert.match(roleText('inserer', { ...coin, repetition: 2 }), /^Répétition 2/);
  assert.doesNotMatch(roleText('inserer', { ...coin, repetition: 1 }), /Répétition/);
  assert.doesNotMatch(roleText('inserer', { ...coin, indexInFormula: 1, repetition: 2 }), /Répétition/);
});
test('caseText : tour du haut selon le solveur', () => {
  for (const c of ['petale-descendre', 'coin-haut']) {
    assert.match(caseText(c, { turnTop: true }).pourquoi, /^Tu tournes le haut/, c);
    assert.doesNotMatch(caseText(c, { turnTop: false }).pourquoi, /tournes le haut pour mettre/, c);
    assert.match(caseText(c, { turnTop: false }).pourquoi, /^Le (pétale|coin) est déjà/, c);
    assert.match(caseText(c).pourquoi, /^Si besoin, tu tournes le haut/, c);
    assert.doesNotMatch(caseText(c).pourquoi, /TOP_/, c);
  }
  assert.equal(caseText('croix-faite', { turnTop: false }), caseText('croix-faite'));
});
test('roleText : dernière insertion du coin', () => {
  const coin = { etape: 'coins', pieceName: 'le coin blanc-rouge-vert', indexInFormula: 3, repetition: 2 };
  assert.match(roleText('inserer', { ...coin, last: false }), /Si le coin blanc-rouge-vert n’est pas encore dans sa case/);
  const t = roleText('inserer', { ...coin, last: true });
  assert.match(t, /Le coin blanc-rouge-vert est maintenant dans sa case, blanc en bas/);
  assert.doesNotMatch(t, /recommence|Si /);
  assert.doesNotMatch(t, NOTATION);
});
test('cas : sans notation', () => {
  for (const c of CASES) {
    const { cas, pourquoi } = caseText(c);
    assert.doesNotMatch(cas, NOTATION, c);
    assert.doesNotMatch(pourquoi, NOTATION, c);
    assert.doesNotMatch(`${cas} ${pourquoi}`, /couche|en haut à droite/, c);
  }
});
test('textes de l’application : tutoiement', () => {
  const src = new URL('../src/', import.meta.url);
  const files = [new URL('../index.html', import.meta.url), ...readdirSync(src).map((f) => new URL(f, src))];
  for (const f of files) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /(?<!\p{L})(vous|votre|vos|(?!assez|chez)\p{L}+ez)(?!\p{L})/iu, f.pathname);
  }
});
