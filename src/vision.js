// Dessin du cube, gabarit de visée, capture caméra, photos simulées, échantillonnage des couleurs.
import { STICKERS } from './cube.js';
import { IMAGE_SIZE, SLOT_CENTERS, slotCenter, slotPolygon, outlineHexagon, slotToSticker } from './geometry.js';

export const SIM_PALETTE = {
  U: [236, 236, 230],
  R: [198, 22, 44],
  F: [18, 150, 72],
  D: [248, 206, 24],
  L: [252, 108, 18],
  B: [22, 72, 186],
};

const rgbCss = ([r, g, b]) => `rgb(${r | 0}, ${g | 0}, ${b | 0})`;

function pathPolygon(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

// Dessine le cube vu selon M. shading : facteur de lumière des faces haut, bas-droite, bas-gauche.
export function drawCube(ctx, state, M, { colors, highlightFace = null, shading = [1, 1, 1], offset = [0, 0] } = {}) {
  const size = ctx.canvas.width;
  ctx.save();
  ctx.translate(offset[0], offset[1]);
  pathPolygon(ctx, outlineHexagon(size));
  ctx.fillStyle = '#141414';
  ctx.fill();
  for (let j = 0; j < 27; j++) {
    const k = shading[Math.floor(j / 9)];
    pathPolygon(ctx, slotPolygon(j, size));
    ctx.fillStyle = rgbCss(colors[state[slotToSticker(M, j)]].map((c) => c * k));
    ctx.fill();
  }
  if (highlightFace) {
    ctx.lineWidth = Math.max(3, size / 90);
    ctx.strokeStyle = '#ff2d95';
    for (let j = 0; j < 27; j++) {
      if (STICKERS[slotToSticker(M, j)].face !== highlightFace) continue;
      pathPolygon(ctx, slotPolygon(j, size));
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Gabarit hexagonal superposé à l'image de la caméra.
export function drawTemplate(canvas) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.lineWidth = size / 200;
  for (const [color, width] of [
    ['rgba(0,0,0,0.6)', 3],
    ['rgba(255,255,255,0.9)', 1],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = (width * size) / 300;
    pathPolygon(ctx, outlineHexagon(size));
    ctx.stroke();
    for (let j = 0; j < 27; j++) {
      pathPolygon(ctx, slotPolygon(j, size, 0.47));
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const j of SLOT_CENTERS) {
    const [x, y] = slotCenter(j, size);
    ctx.beginPath();
    ctx.arc(x, y, size / 120, 0, 2 * Math.PI);
    ctx.fill();
  }
}

// Capture le carré central de l'image vidéo (ce que montre le viseur, en object-fit: cover).
export function captureVideoFrame(video) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = IMAGE_SIZE;
  const side = Math.min(video.videoWidth, video.videoHeight);
  const sx = (video.videoWidth - side) / 2;
  const sy = (video.videoHeight - side) / 2;
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(video, sx, sy, side, side, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
  return canvas;
}

// Photo simulée : fond, décalage de cadrage, éclairage inégal des faces, bruit de capteur.
export function renderSyntheticPhoto(state, M, rng = Math.random) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = IMAGE_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const g = ctx.createLinearGradient(0, 0, IMAGE_SIZE, IMAGE_SIZE);
  const base = 90 + rng() * 80;
  g.addColorStop(0, rgbCss([base + 30, base + 25, base + 20]));
  g.addColorStop(1, rgbCss([base - 40, base - 40, base - 35]));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, IMAGE_SIZE, IMAGE_SIZE);
  const jitter = () => (rng() - 0.5) * 12;
  drawCube(ctx, state, M, {
    colors: SIM_PALETTE,
    shading: [1, 0.8 + rng() * 0.08, 0.88 + rng() * 0.08],
    offset: [jitter(), jitter()],
  });
  const img = ctx.getImageData(0, 0, IMAGE_SIZE, IMAGE_SIZE);
  for (let i = 0; i < img.data.length; i += 4) {
    for (let c = 0; c < 3; c++) img.data[i + c] += (rng() - 0.5) * 30;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const median = (values) => {
  const s = values.slice().sort((a, b) => a - b);
  return s[s.length >> 1];
};

// Couleur médiane d'une petite fenêtre au centre de chaque emplacement.
export function sampleCanvas(canvas) {
  const size = canvas.width;
  const { data } = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, size, size);
  const r = Math.round(size / 85);
  return Array.from({ length: 27 }, (_, j) => {
    const [cx, cy] = slotCenter(j, size).map(Math.round);
    const ch = [[], [], []];
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const i = (y * size + x) * 4;
        for (let c = 0; c < 3; c++) ch[c].push(data[i + c]);
      }
    }
    return ch.map(median);
  });
}

// Photo analysée : couleur retenue pour chaque facette, facettes corrigées entourées de rouge.
export function drawAnalysis(target, photo, slotColors, repairedSlots = []) {
  const ctx = target.getContext('2d');
  const size = target.width;
  ctx.drawImage(photo, 0, 0, size, size);
  for (let j = 0; j < 27; j++) {
    const [x, y] = slotCenter(j, size);
    ctx.beginPath();
    ctx.arc(x, y, SLOT_CENTERS.includes(j) ? size / 28 : size / 40, 0, 2 * Math.PI);
    ctx.fillStyle = slotColors ? rgbCss(slotColors[j]) : 'transparent';
    ctx.fill();
    const repaired = repairedSlots.includes(j);
    ctx.lineWidth = repaired ? size / 70 : size / 200;
    ctx.strokeStyle = repaired ? '#ff1744' : '#fff';
    ctx.stroke();
  }
}
