/* Solveur Kociemba (cubejs) exécuté hors du fil principal. Script classique, pas un module. */
/* global importScripts, Cube */
importScripts('../vendor/cubejs/cube.js', '../vendor/cubejs/solve.js');

const t0 = performance.now();
try {
  Cube.initSolver();
  self.postMessage({ type: 'ready', ms: Math.round(performance.now() - t0) });
} catch (err) {
  self.postMessage({ type: 'init-error', message: String(err) });
}

self.onmessage = (event) => {
  const { type, facelets } = event.data;
  if (type !== 'solve') return;
  try {
    const t = performance.now();
    const moves = Cube.fromString(facelets).solve();
    self.postMessage({ type: 'solution', moves, ms: Math.round(performance.now() - t) });
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err) });
  }
};
