// Dessin du cube en 3D : 26 petits cubes, une couche (ou tout le cube) pouvant tourner d'un angle quelconque.
import { FRAMES, STICKERS, stickerAt, applyMove, parseMove, add, scale, dot, cross } from './cube.js';
import { project } from './geometry.js';

const AXES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const ROTATION_AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const VIEW_DIR = [1, 1, 1];
const BODY = '#141414';
const FACE_OUTLINE = '#ff2d95';
const PIECE_OUTLINE = '#ffd400';
const OUTLINE_SHADOW = '#1a1a1a';
const DURATION = 600;

// Deux directions orthogonales à la normale n, pour tracer un carré dans son plan.
function tangents(n) {
  const t1 = n[0] !== 0 ? [0, 1, 0] : [1, 0, 0];
  return [t1, cross(n, t1)];
}

// Coins d'un carré de centre c et de demi-côté h, dans le plan de normale n, parcourus dans l'ordre.
function square(c, n, h) {
  const [t1, t2] = tangents(n);
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => add(c, add(scale(t1, a * h), scale(t2, b * h))));
}

// Rotation d'angle θ dans le sens horaire vu depuis l'extrémité de l'axe (sens de rotateClockwise dans cube.js).
function rotate(axis, theta, v) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const d = dot(axis, v) * (1 - c);
  const x = cross(axis, v);
  return v.map((vk, k) => vk * c - x[k] * s + axis[k] * d);
}

const times = (M, v) => M.map((row) => dot(row, v));

// Les faces du cube au repos : corps et autocollants, avec le petit cube qui les porte.
const PIECES = [];
for (const x of [-1, 0, 1]) {
  for (const y of [-1, 0, 1]) {
    for (const z of [-1, 0, 1]) {
      const p = [x, y, z];
      if (!x && !y && !z) continue;
      for (const n of AXES) {
        PIECES.push({ p, n, center: add(p, scale(n, 0.5)), corners: square(add(p, scale(n, 0.5)), n, 0.5), sticker: null });
        if (dot(p, n) === 1) {
          const c = add(p, scale(n, 0.501));
          PIECES.push({ p, n, center: c, corners: square(c, n, 0.44), sticker: stickerAt(p, n) });
        }
      }
    }
  }
}

// Axe de la rotation et petits cubes concernés par un mouvement.
function turnOf(move) {
  const { face } = parseMove(move);
  if (ROTATION_AXES[face]) return { axis: ROTATION_AXES[face], inLayer: () => true };
  const axis = FRAMES[face].n;
  return { axis, inLayer: (p) => dot(p, axis) === 1 };
}

// Quads visibles, du plus loin au plus proche. fill : 'body' ou lettre de la facette.
export function cubeQuads(state, M, { size, turn = null }) {
  const t = turn && turnOf(turn.move);
  const quads = [];
  for (const piece of PIECES) {
    const moved = t && t.inLayer(piece.p);
    const r = (v) => (moved ? rotate(t.axis, turn.angle, v) : v);
    const n = times(M, r(piece.n));
    if (dot(n, VIEW_DIR) <= 1e-9) continue;
    quads.push({
      depth: dot(times(M, r(piece.center)), VIEW_DIR),
      points: piece.corners.map((v) => project(times(M, r(v)), size)),
      fill: piece.sticker === null ? 'body' : state[piece.sticker],
      sticker: piece.sticker,
    });
  }
  quads.sort((a, b) => a.depth - b.depth);
  return quads.map(({ points, fill, sticker }) => ({ points, fill, sticker }));
}

const rgbCss = ([r, g, b]) => `rgb(${r | 0}, ${g | 0}, ${b | 0})`;

function pathPolygon(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

// Peint le cube ; entoure en rose les facettes de la face highlightFace, en jaune celles de highlightStickers.
// Chaque entourage est tracé juste après son autocollant : les quads plus proches, peints ensuite, le recouvrent.
export function drawCube3D(ctx, state, M, { colors, turn = null, highlightFace = null, highlightStickers = [] } = {}) {
  const size = ctx.canvas.width;
  const quads = cubeQuads(state, M, { size, turn });
  const outlineWidth = Math.max(3, size / 90);
  ctx.clearRect(0, 0, size, ctx.canvas.height);
  for (const q of quads) {
    pathPolygon(ctx, q.points);
    ctx.fillStyle = q.fill === 'body' ? BODY : rgbCss(colors[q.fill]);
    ctx.fill();
    if (q.fill === 'body') {
      // Trait de même couleur : masque les fines lignes claires entre quads voisins.
      ctx.strokeStyle = BODY;
      ctx.lineWidth = 1;
      ctx.stroke();
      continue;
    }
    for (const [color, keep] of [
      [FACE_OUTLINE, highlightFace && STICKERS[q.sticker].face === highlightFace],
      [PIECE_OUTLINE, highlightStickers.includes(q.sticker)],
    ]) {
      if (!keep) continue;
      // Trait sombre plus large dessous : l'entourage reste lisible sur une facette claire.
      ctx.strokeStyle = OUTLINE_SHADOW;
      ctx.lineWidth = outlineWidth * 1.8;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = outlineWidth;
      ctx.stroke();
    }
  }
}

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

// Anime le mouvement sur chaque vue, puis peint l'état final et appelle onDone. Renvoie l'annulation.
export function animateMove(views, state, move, opts, onDone) {
  const after = applyMove(state, move);
  const finish = () => {
    for (const { ctx, M } of views) drawCube3D(ctx, after, M, opts);
    onDone?.();
  };
  if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
    finish();
    return () => {};
  }
  const { turns } = parseMove(move);
  // Le quart de tour inverse se joue dans son sens (−90°), pas en trois quarts de tour.
  const total = turns === 3 ? -Math.PI / 2 : (turns * Math.PI) / 2;
  let start = null;
  let frame = null;
  const step = (now) => {
    start ??= now;
    const u = Math.min(1, (now - start) / DURATION);
    if (u >= 1) {
      frame = null;
      finish();
      return;
    }
    const turn = { move, angle: total * easeInOut(u) };
    for (const { ctx, M } of views) drawCube3D(ctx, state, M, { ...opts, turn });
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  };
}
