// Couleurs : conversion Lab, distance, classification sous contrainte (9 facettes par couleur).

function linear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function srgbToLab([r, g, b]) {
  const R = linear(r);
  const G = linear(g);
  const B = linear(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

// Distance Lab où la luminosité pèse moitié moins : l'éclairage varie d'une face à l'autre.
export function colorDistance(a, b) {
  return Math.hypot((a[0] - b[0]) * 0.5, a[1] - b[1], a[2] - b[2]);
}

// Affectation de coût minimal (méthode hongroise), matrice carrée. Renvoie la colonne de chaque ligne.
export function hungarian(cost) {
  const n = cost.length;
  const INF = Infinity;
  const u = new Array(n + 1).fill(0);
  const v = new Array(n + 1).fill(0);
  const p = new Array(n + 1).fill(0);
  const way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(n + 1).fill(INF);
    const used = new Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = INF;
      let j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const result = new Array(n);
  for (let j = 1; j <= n; j++) result[p[j] - 1] = j - 1;
  return result;
}

const mean = (vectors) => vectors[0].map((_, k) => vectors.reduce((s, v) => s + v[k], 0) / vectors.length);

// Classe les 54 facettes en 6 couleurs de 9 facettes. Les centres fixent la couleur de référence
// de chaque classe ; les références sont ensuite recalculées comme moyennes de leurs facettes.
export function classify(labs, centerIndexes, iterations = 2) {
  let refs = centerIndexes.map((i) => labs[i]);
  let labels = null;
  for (let it = 0; it < iterations; it++) {
    const cost = labs.map((lab, i) => {
      const ownClass = centerIndexes.indexOf(i);
      return Array.from({ length: labs.length }, (_, j) => {
        const c = Math.floor(j / 9);
        if (ownClass >= 0) return c === ownClass ? 0 : 1e6;
        return colorDistance(lab, refs[c]);
      });
    });
    labels = hungarian(cost).map((j) => Math.floor(j / 9));
    refs = refs.map((_, c) => mean(labs.filter((_, i) => labels[i] === c)));
  }
  const dists = labs.map((lab) => refs.map((r) => colorDistance(lab, r)));
  const alts = [];
  const margins = labels.map((c, i) => {
    let best = Infinity;
    dists[i].forEach((d, k) => {
      if (k !== c && d < best) {
        best = d;
        alts[i] = k;
      }
    });
    return best - dists[i][c];
  });
  return { labels, refs, dists, margins, alts };
}

const REFERENCE_NAMES = [
  ['blanc', [240, 240, 240]],
  ['jaune', [255, 213, 0]],
  ['rouge', [196, 30, 58]],
  ['orange', [255, 110, 0]],
  ['bleu', [0, 81, 186]],
  ['vert', [0, 158, 96]],
];

// Nomme les 6 classes, un nom différent par classe.
export function nameClasses(refs) {
  const names = REFERENCE_NAMES.map(([, rgb]) => srgbToLab(rgb));
  const assignment = hungarian(refs.map((r) => names.map((n) => colorDistance(r, n))));
  return assignment.map((k) => REFERENCE_NAMES[k][0]);
}
