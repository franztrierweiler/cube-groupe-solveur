import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { SOLVED, FACES, applyMoves, invertMoves, parseMoves, randomScramble, PHASE2_MOVES } from '../src/cube.js';
import { validate, CORNER_FACELETS, EDGE_FACELETS } from '../src/validate.js';
import { VIEW_A, VIEW_B_HYPOTHESES, slotToSticker } from '../src/geometry.js';
import { analyze } from '../src/analysis.js';
import { phaseBoundary, inSubgroupH } from '../src/phases.js';

const require = createRequire(import.meta.url);
const Cube = require('../vendor/cubejs/cube.js');
require('../vendor/cubejs/solve.js');

// Générateur pseudo-aléatoire reproductible.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('les mouvements coïncident avec ceux de cubejs', () => {
  for (const face of FACES) {
    for (const suffix of ['', '2', "'"]) {
      const m = face + suffix;
      assert.equal(applyMoves(SOLVED, m), new Cube().move(m).asString(), m);
    }
  }
  const seq = randomScramble(40, rng(1)).join(' ');
  assert.equal(applyMoves(SOLVED, seq), new Cube().move(seq).asString());
});

test('(R U) est d’ordre 105', () => {
  const ru = Array(105).fill('R U').join(' ');
  assert.equal(applyMoves(SOLVED, ru), SOLVED);
  assert.notEqual(applyMoves(SOLVED, Array(35).fill('R U').join(' ')), SOLVED);
});

test('une suite suivie de son inverse revient au cube résolu', () => {
  const seq = randomScramble(30, rng(2));
  assert.equal(applyMoves(applyMoves(SOLVED, seq), invertMoves(seq)), SOLVED);
});

test('validation : états mélangés valides', () => {
  const r = rng(3);
  for (let i = 0; i < 50; i++) {
    const v = validate(applyMoves(SOLVED, randomScramble(25, r)));
    assert.ok(v.ok, v.errors.join(' '));
  }
});

const twistCorner = (s, i) => {
  const a = [...s];
  const [x, y, z] = CORNER_FACELETS[i];
  [a[x], a[y], a[z]] = [s[z], s[x], s[y]];
  return a.join('');
};
const swapEdges = (s, i, j) => {
  const a = [...s];
  EDGE_FACELETS[i].forEach((k, n) => {
    a[k] = s[EDGE_FACELETS[j][n]];
    a[EDGE_FACELETS[j][n]] = s[k];
  });
  return a.join('');
};

test('validation : coin vrillé, arête retournée, parité, doublon', () => {
  const s = applyMoves(SOLVED, randomScramble(25, rng(4)));
  assert.match(validate(twistCorner(s, 0)).errors.join(), /Torsion/);
  const flipped = [...s];
  const [a, b] = EDGE_FACELETS[3];
  [flipped[a], flipped[b]] = [s[b], s[a]];
  assert.match(validate(flipped.join('')).errors.join(), /Retournement/);
  assert.match(validate(swapEdges(s, 0, 1)).errors.join(), /Parité/);
  const dup = [...s];
  CORNER_FACELETS[1].forEach((k, n) => (dup[k] = s[CORNER_FACELETS[0][n]]));
  assert.match(validate(dup.join('')).errors.join(), /apparaît 2 fois/);
});

test('les deux photos couvrent les 54 facettes, pour chaque hypothèse', () => {
  for (const { M } of VIEW_B_HYPOTHESES) {
    const seen = new Set();
    for (let j = 0; j < 27; j++) {
      seen.add(slotToSticker(VIEW_A, j));
      seen.add(slotToSticker(M, j));
    }
    assert.equal(seen.size, 54);
  }
});

const PALETTE = { U: [236, 236, 230], R: [198, 22, 44], F: [18, 150, 72], D: [248, 206, 24], L: [252, 108, 18], B: [22, 72, 186] };
function photo(state, M, r, shading = [1, 0.85, 0.92]) {
  return Array.from({ length: 27 }, (_, j) => {
    const k = shading[Math.floor(j / 9)];
    return PALETTE[state[slotToSticker(M, j)]].map((c) => Math.max(0, Math.min(255, c * k + (r() - 0.5) * 20)));
  });
}

test('analyse : reconstruction exacte pour les 3 orientations de la photo 2', () => {
  const r = rng(5);
  for (let i = 0; i < 12; i++) {
    const state = applyMoves(SOLVED, randomScramble(25, r));
    const h = i % 3;
    const res = analyze(photo(state, VIEW_A, r), photo(state, VIEW_B_HYPOTHESES[h].M, r));
    assert.ok(res.ok, res.errors.join(' '));
    assert.equal(res.state, state);
    assert.equal(res.hypothesis, h);
  }
});

test('analyse : même sommet photographié deux fois', () => {
  const r = rng(6);
  const state = applyMoves(SOLVED, randomScramble(25, r));
  const res = analyze(photo(state, VIEW_A, r), photo(state, VIEW_A, r));
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /même sommet/);
});

test('analyse : cube au coin vrillé refusé', () => {
  const r = rng(7);
  const state = twistCorner(applyMoves(SOLVED, randomScramble(25, r)), 1);
  const res = analyze(photo(state, VIEW_A, r), photo(state, VIEW_B_HYPOTHESES[0].M, r));
  assert.equal(res.ok, false);
});

test('Kociemba (cubejs) : solution vérifiée et frontière des phases', () => {
  Cube.initSolver();
  const r = rng(8);
  for (let i = 0; i < 5; i++) {
    const state = applyMoves(SOLVED, randomScramble(25, r));
    const moves = parseMoves(Cube.fromString(state).solve());
    assert.equal(applyMoves(state, moves), SOLVED);
    const b = phaseBoundary(state, moves);
    assert.ok(moves.slice(b).every((m) => PHASE2_MOVES.has(m)));
    assert.ok(inSubgroupH(validate(applyMoves(state, moves.slice(0, b))).cubie));
  }
});

test('analyse : deux arêtes échangées refusées, sans correction abusive', () => {
  const r = rng(9);
  for (let i = 0; i < 10; i++) {
    const state = swapEdges(applyMoves(SOLVED, randomScramble(25, r)), 0, 1);
    const res = analyze(photo(state, VIEW_A, r), photo(state, VIEW_B_HYPOTHESES[i % 3].M, r));
    assert.equal(res.ok, false);
    assert.match(res.errors.join(), /Parité/);
  }
});
