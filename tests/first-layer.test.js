import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, FACES, applyMove, applyMoves, randomScramble, isRotation } from '../src/cube.js';
import { describeMove } from '../src/explain.js';
import { orientWhiteDown, daisyDone, crossDone, whiteFaceDone } from '../src/first-layer.js';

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
