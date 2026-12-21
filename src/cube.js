// Modèle du cube en facettes.
// Un état est une chaîne de 54 lettres, faces dans l'ordre standard de Kociemba :
// U (haut), R (droite), F (avant), D (bas), L (gauche), B (arrière), 9 facettes par face.
// Chaque lettre désigne la face dont la facette porte la couleur du centre.

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];

// Repère de chaque face : normale sortante, direction des colonnes, direction des lignes.
// Axes : x vers la droite (R), y vers le haut (U), z vers l'avant (F).
export const FRAMES = {
  U: { n: [0, 1, 0], col: [1, 0, 0], row: [0, 0, 1] },
  R: { n: [1, 0, 0], col: [0, 0, -1], row: [0, -1, 0] },
  F: { n: [0, 0, 1], col: [1, 0, 0], row: [0, -1, 0] },
  D: { n: [0, -1, 0], col: [1, 0, 0], row: [0, 0, -1] },
  L: { n: [-1, 0, 0], col: [0, 0, 1], row: [0, -1, 0] },
  B: { n: [0, 0, -1], col: [-1, 0, 0], row: [0, -1, 0] },
};

export const add = (a, b) => a.map((x, i) => x + b[i]);
export const scale = (a, k) => a.map((x) => x * k);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

// Les 54 facettes : position du cubie (coordonnées dans {-1, 0, 1}) et normale.
export const STICKERS = FACES.flatMap((face, f) => {
  const { n, col, row } = FRAMES[face];
  return Array.from({ length: 9 }, (_, i) => {
    const c = (i % 3) - 1;
    const r = Math.floor(i / 3) - 1;
    return { index: f * 9 + i, face, n, col, row, pos: add(n, add(scale(col, c), scale(row, r))) };
  });
});

const keyOf = (pos, n) => `${pos.join(',')}|${n.join(',')}`;
const BY_KEY = new Map(STICKERS.map((s) => [keyOf(s.pos, s.n), s.index]));

export function stickerAt(pos, n) {
  const index = BY_KEY.get(keyOf(pos, n));
  if (index === undefined) throw new Error(`Aucune facette en ${pos} de normale ${n}`);
  return index;
}

// Quart de tour horaire, vu depuis l'extrémité de l'axe : v' = a(a·v) − a×v.
function rotateClockwise(axis, v) {
  const d = dot(axis, v);
  const c = cross(axis, v);
  return axis.map((a, k) => a * d - c[k]);
}

// Pour chaque face, SOURCE[face][t] = facette dont le contenu arrive en t après un quart de tour.
const SOURCE = Object.fromEntries(
  FACES.map((face) => {
    const axis = FRAMES[face].n;
    const src = STICKERS.map((s) => s.index);
    for (const s of STICKERS) {
      if (dot(s.pos, axis) !== 1) continue;
      src[stickerAt(rotateClockwise(axis, s.pos), rotateClockwise(axis, s.n))] = s.index;
    }
    return [face, src];
  }),
);

// Rotations du cube entier : x comme R, y comme U, z comme F, sur toutes les facettes.
const ROTATION_AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
for (const [name, axis] of Object.entries(ROTATION_AXES)) {
  const src = STICKERS.map((s) => s.index);
  for (const s of STICKERS) {
    src[stickerAt(rotateClockwise(axis, s.pos), rotateClockwise(axis, s.n))] = s.index;
  }
  SOURCE[name] = src;
}

export const isRotation = (token) => /^[xyz](2|'|)$/.test(token);

export const SOLVED = FACES.map((f) => f.repeat(9)).join('');

export function parseMove(token) {
  const m = /^([URFDLBxyz])(2|'|)$/.exec(token);
  if (!m) throw new Error(`Mouvement inconnu : ${token}`);
  return { face: m[1], turns: m[2] === '2' ? 2 : m[2] === "'" ? 3 : 1 };
}

export function parseMoves(sequence) {
  if (Array.isArray(sequence)) return sequence;
  return sequence.trim().split(/\s+/).filter(Boolean);
}

export function applyMove(state, token) {
  const { face, turns } = parseMove(token);
  const src = SOURCE[face];
  let s = state;
  for (let k = 0; k < turns; k++) {
    const prev = s;
    s = src.map((i) => prev[i]).join('');
  }
  return s;
}

export function applyMoves(state, sequence) {
  return parseMoves(sequence).reduce(applyMove, state);
}

export function invertMove(token) {
  const { face, turns } = parseMove(token);
  return turns === 2 ? `${face}2` : turns === 1 ? `${face}'` : face;
}

export function invertMoves(sequence) {
  return parseMoves(sequence).slice().reverse().map(invertMove);
}

export function randomScramble(length = 25, rng = Math.random) {
  const moves = [];
  let previous = null;
  while (moves.length < length) {
    const face = FACES[Math.floor(rng() * 6)];
    if (face === previous) continue;
    moves.push(face + ['', '2', "'"][Math.floor(rng() * 3)]);
    previous = face;
  }
  return moves;
}

// Mouvements de la phase 2 de Kociemba : ils laissent le cube dans le sous-groupe H.
export const PHASE2_MOVES = new Set(['U', "U'", 'U2', 'D', "D'", 'D2', 'R2', 'L2', 'F2', 'B2']);
