// Géométrie des deux photos : vue isométrique d'un sommet, 3 faces, 27 emplacements de facettes.
import { STICKERS, stickerAt, add, scale, dot } from './cube.js';

// Une vue est une rotation M : coordonnées du cube → coordonnées de vue.
// En coordonnées de vue, l'appareil regarde le sommet (1, 1, 1) : face +y en haut,
// face +z en bas à gauche, face +x en bas à droite.
export const VIEW_A = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

// Les 3 rotations qui amènent le sommet opposé (−1, −1, −1) face à l'appareil.
// Elles diffèrent d'un tiers de tour autour de la grande diagonale.
export const VIEW_B_HYPOTHESES = [
  {
    label: 'face du bas en haut',
    M: [
      [0, 0, -1],
      [0, -1, 0],
      [-1, 0, 0],
    ],
  },
  {
    label: 'face gauche en haut',
    M: [
      [0, -1, 0],
      [-1, 0, 0],
      [0, 0, -1],
    ],
  },
  {
    label: 'face arrière en haut',
    M: [
      [-1, 0, 0],
      [0, 0, -1],
      [0, -1, 0],
    ],
  },
];

const transposeTimes = (M, v) => [0, 1, 2].map((k) => M[0][k] * v[0] + M[1][k] * v[1] + M[2][k] * v[2]);

// Emplacements visibles d'une photo, en coordonnées de vue : les facettes U, R, F de la vue identité.
// Emplacements 0–8 : face du haut ; 9–17 : face en bas à droite ; 18–26 : face en bas à gauche.
export const SLOTS = STICKERS.slice(0, 27);
export const SLOT_CENTERS = [4, 13, 22];

// Facette du cube vue à l'emplacement j d'une photo prise selon la vue M.
export function slotToSticker(M, j) {
  const s = SLOTS[j];
  return stickerAt(transposeTimes(M, s.pos), transposeTimes(M, s.n));
}

export const IMAGE_SIZE = 600;
const C30 = Math.cos(Math.PI / 6);

// Projection isométrique ; le sommet visible tombe au centre de l'image.
export function project([x, y, z], size = IMAGE_SIZE) {
  const k = size * 0.15;
  return [size / 2 + k * (x - z) * C30, size / 2 + k * (-y + (x + z) / 2)];
}

const slotCenter3d = (s) => add(s.pos, scale(s.n, 0.5));

export function slotCenter(j, size = IMAGE_SIZE) {
  return project(slotCenter3d(SLOTS[j]), size);
}

export function slotPolygon(j, size = IMAGE_SIZE, inset = 0.44) {
  const s = SLOTS[j];
  const c = slotCenter3d(s);
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => project(add(c, add(scale(s.col, a * inset), scale(s.row, b * inset))), size));
}

// Silhouette hexagonale du cube.
export function outlineHexagon(size = IMAGE_SIZE) {
  const pts = [];
  for (const x of [-1.5, 1.5]) {
    for (const y of [-1.5, 1.5]) {
      for (const z of [-1.5, 1.5]) {
        const p = [x, y, z];
        if (Math.abs(dot(p, [1, 1, 1])) < 4) pts.push(project(p, size));
      }
    }
  }
  const c = size / 2;
  return pts.sort((a, b) => Math.atan2(a[1] - c, a[0] - c) - Math.atan2(b[1] - c, b[0] - c));
}
