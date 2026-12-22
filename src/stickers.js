// Autocollants en pixel art de l'écran d'accueil : dessinés en très basse résolution,
// puis agrandis par le CSS (image-rendering: pixelated).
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

// Date du jour écrite à la craie, comme en haut d'un tableau d'école.
function writeDate(el) {
  const d = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  el.textContent = d.charAt(0).toUpperCase() + d.slice(1);
}

export function drawStickers() {
  writeDate(document.getElementById('craie-date'));
  drawFlower(document.getElementById('sticker-fleur'));
  drawSlate(document.getElementById('sticker-ardoise'));
}
