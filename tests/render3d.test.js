import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, applyMove, applyMoves, parseMove, randomScramble } from '../src/cube.js';
import { VIEW_A, VIEW_B_HYPOTHESES, slotCenter, slotToSticker } from '../src/geometry.js';
import { cubeQuads, drawCube3D } from '../src/render3d.js';

// Générateur pseudo-aléatoire reproductible.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// Le point est-il dans le polygone convexe (sommets dans un sens quelconque) ?
function inConvex(points, [px, py]) {
  let sign = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    const c = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    if (Math.abs(c) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(c);
    else if (Math.sign(c) !== sign) return false;
  }
  return true;
}

// Couleur peinte au point (px, py) : dernier quad (le plus proche) qui le contient.
function colorAt(quads, point) {
  for (let i = quads.length - 1; i >= 0; i--) {
    if (inConvex(quads[i].points, point)) return quads[i].fill;
  }
  return null;
}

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

// Contexte factice : enregistre les remplissages et les traits, avec leur couleur.
function recordingContext(size) {
  const ops = [];
  return {
    ops,
    canvas: { width: size, height: size },
    clearRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {
      ops.push({ op: 'fill', style: this.fillStyle });
    },
    stroke() {
      ops.push({ op: 'stroke', style: this.strokeStyle });
    },
  };
}

test('entourage d’une pièce tracé juste après son autocollant, avant les quads plus proches', () => {
  const colors = Object.fromEntries(['U', 'R', 'F', 'D', 'L', 'B'].map((c) => [c, [0, 0, 0]]));
  const ctx = recordingContext(300);
  // Facette R3, tournée avec la couche R à mi-course : des quads plus proches la suivent.
  drawCube3D(ctx, SOLVED, VIEW_A, { colors, highlightStickers: [11], turn: { move: 'R', angle: Math.PI / 4 } });
  const i = ctx.ops.findIndex((o) => o.op === 'stroke' && o.style === '#ffd400');
  assert.ok(i > 0, 'entourage jaune tracé');
  assert.equal(ctx.ops[i - 1].op, 'stroke');
  assert.equal(ctx.ops[i - 2].op, 'fill');
  assert.ok(ctx.ops.slice(i + 1).some((o) => o.op === 'fill'), 'des quads plus proches sont peints après');
});
