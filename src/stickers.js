// Autocollants en pixel art de l'écran d'accueil : dessinés en très basse résolution,
// puis agrandis par le CSS (image-rendering: pixelated).
import { SOLVED, applyMoves } from './cube.js';
import { VIEW_A } from './geometry.js';
import { drawCube, SIM_PALETTE } from './vision.js';

// Cube mélangé, vu depuis un sommet.
function drawPixelCube(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawCube(ctx, applyMoves(SOLVED, "R U R' F2 L D'"), VIEW_A, { colors: SIM_PALETTE, shading: [1, 0.82, 0.92] });
}

// Marguerite : centre jaune, quatre pétales blancs (première étape de la méthode).
const FLOWER = [
  '....www....',
  '...wwwww...',
  '...wwwww...',
  '.ww.www.ww.',
  'wwww.y.wwww',
  'wwwwyyywwww',
  'wwww.y.wwww',
  '.ww.www.ww.',
  '...wwwww...',
  '...wwwww...',
  '....www....',
];
const FLOWER_COLORS = { w: '#f4f4ef', y: '#f8ce18' };

function drawFlower(canvas) {
  const ctx = canvas.getContext('2d');
  FLOWER.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === '.') return;
      ctx.fillStyle = FLOWER_COLORS[c];
      ctx.fillRect(x, y, 1, 1);
    }),
  );
}

// Petite ardoise portant la suite des coins, en lettres de 5 pixels de haut.
const GLYPHS = {
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  "'": ['#', '#', '.', '.', '.'],
};
const SLATE_TEXT = "RUR'U'";

function drawSlate(canvas) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.fillStyle = '#a8501c';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0d5c3e';
  ctx.fillRect(1, 1, w - 2, h - 2);
  ctx.fillStyle = '#f4f4ef';
  let x = 4;
  for (const c of SLATE_TEXT) {
    const g = GLYPHS[c];
    g.forEach((row, y) => [...row].forEach((p, dx) => p === '#' && ctx.fillRect(x + dx, 3 + y, 1, 1)));
    x += g[0].length + 1;
  }
}

export function drawStickers() {
  drawPixelCube(document.getElementById('sticker-cube'));
  drawFlower(document.getElementById('sticker-fleur'));
  drawSlate(document.getElementById('sticker-ardoise'));
}
