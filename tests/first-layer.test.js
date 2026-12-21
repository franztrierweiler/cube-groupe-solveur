import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, applyMove, applyMoves, randomScramble, isRotation } from '../src/cube.js';
import { describeMove } from '../src/explain.js';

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
