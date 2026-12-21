// Chaîne d'analyse : échantillons de couleur des deux photos → état du cube validé.
import { FACES } from './cube.js';
import { VIEW_A, VIEW_B_HYPOTHESES, slotToSticker } from './geometry.js';
import { srgbToLab, colorDistance, classify, nameClasses } from './colors.js';
import { validate } from './validate.js';

// Indices des centres parmi les 54 échantillons (27 de la photo 1, puis 27 de la photo 2).
export const CENTER_SAMPLES = [4, 13, 22, 31, 40, 49];
const DISTINCT_THRESHOLD = 15;
const REPAIR_CANDIDATES = 10;
// Écart de distance en dessous duquel une facette hésite entre deux couleurs.
const AMBIGUOUS_MARGIN = 12;

// Construit l'état (lettres de face) pour une hypothèse d'orientation de la photo 2.
function buildState(labels, M) {
  const classes = new Array(54);
  for (let j = 0; j < 27; j++) classes[slotToSticker(VIEW_A, j)] = labels[j];
  for (let j = 0; j < 27; j++) classes[slotToSticker(M, j)] = labels[27 + j];
  const faceOfClass = [];
  FACES.forEach((face, f) => {
    faceOfClass[classes[9 * f + 4]] = face;
  });
  return { state: classes.map((c) => faceOfClass[c]).join(''), faceOfClass };
}

function evaluate(labels, names) {
  return VIEW_B_HYPOTHESES.map((h, k) => {
    const { state, faceOfClass } = buildState(labels, h.M);
    const nameOf = (letter) => names[faceOfClass.indexOf(letter)];
    return { hypothesis: k, state, faceOfClass, validation: validate(state, nameOf) };
  });
}

const mean = (vs) => vs[0].map((_, k) => vs.reduce((s, v) => s + v[k], 0) / vs.length);

// rgbA, rgbB : 27 couleurs [r, g, b] chacune, dans l'ordre des emplacements.
export function analyze(rgbA, rgbB) {
  const rgb = [...rgbA, ...rgbB];
  const labs = rgb.map(srgbToLab);
  const checks = [];
  const fail = (errors) => ({ ok: false, checks, errors, sampleRgb: rgb });

  // 1. Les six centres doivent être de couleurs distinctes.
  const centers = CENTER_SAMPLES.map((i) => labs[i]);
  let shared = 0;
  for (let a = 0; a < 3; a++) {
    if ([3, 4, 5].some((b) => colorDistance(centers[a], centers[b]) < DISTINCT_THRESHOLD)) shared++;
  }
  if (shared === 3) {
    checks.push({ ok: false, text: 'Les deux photos montrent le même sommet' });
    return fail(['Les trois centres de la photo 2 ont les couleurs de ceux de la photo 1 : le même sommet a été photographié deux fois. Retournez le cube pour photographier le sommet opposé.']);
  }
  if (shared > 0) {
    checks.push({ ok: false, text: 'Les photos ont des faces en commun' });
    return fail(['Certaines faces apparaissent sur les deux photos : la photo 2 doit montrer le sommet opposé au premier, avec les trois faces encore jamais photographiées.']);
  }
  for (let a = 0; a < 6; a++) {
    for (let b = a + 1; b < 6; b++) {
      if (colorDistance(centers[a], centers[b]) < DISTINCT_THRESHOLD) {
        checks.push({ ok: false, text: 'Deux centres ont la même couleur' });
        return fail([`Deux centres de la photo ${a < 3 ? 1 : 2} ont des couleurs trop proches. Vérifiez le cadrage et l'éclairage.`]);
      }
    }
  }
  checks.push({ ok: true, text: 'Six centres de couleurs distinctes, aucune face photographiée deux fois' });

  // 2. Classification sous contrainte : 9 facettes par couleur.
  const cls = classify(labs, CENTER_SAMPLES);
  const names = nameClasses(cls.refs);
  checks.push({ ok: true, text: '54 facettes réparties en 6 couleurs de 9 facettes' });

  // 3. Orientation de la photo 2 : on garde l'hypothèse qui donne un cube valide.
  let candidates = evaluate(cls.labels, names);
  let valid = candidates.filter((c) => c.validation.ok);
  let labels = cls.labels;
  let repaired = [];

  // 4. Sinon, échange de deux facettes parmi les moins sûres.
  if (valid.length === 0) {
    const unsure = cls.margins
      .map((m, i) => [m, i])
      .filter(([m, i]) => !CENTER_SAMPLES.includes(i) && m < AMBIGUOUS_MARGIN)
      .sort((x, y) => x[0] - y[0])
      .slice(0, REPAIR_CANDIDATES)
      .map(([, i]) => i);
    let best = null;
    for (let x = 0; x < unsure.length; x++) {
      for (let y = x + 1; y < unsure.length; y++) {
        const a = unsure[x];
        const b = unsure[y];
        const la = cls.labels[a];
        const lb = cls.labels[b];
        // L'échange n'est plausible que si chaque facette hésite justement avec la couleur de l'autre.
        if (la === lb || cls.alts[a] !== lb || cls.alts[b] !== la) continue;
        const extra = cls.dists[a][lb] + cls.dists[b][la] - cls.dists[a][la] - cls.dists[b][lb];
        if (best && extra >= best.extra) continue;
        const swapped = cls.labels.slice();
        swapped[a] = lb;
        swapped[b] = la;
        const ok = evaluate(swapped, names).filter((c) => c.validation.ok);
        if (ok.length) best = { extra, labels: swapped, valid: ok, repaired: [a, b] };
      }
    }
    if (best) {
      ({ labels, valid, repaired } = best);
      checks.push({ ok: true, text: `Deux facettes douteuses corrigées pour obtenir un cube valide` });
    }
  }

  if (valid.length === 0) {
    const closest = candidates.reduce((m, c) => (c.validation.errors.length < m.validation.errors.length ? c : m));
    checks.push({ ok: false, text: 'Aucune orientation de la photo 2 ne donne un cube valide' });
    return { ...fail(closest.validation.errors), labels, classRgb: classRgb(rgb, labels), names };
  }

  const chosen = valid[0];
  checks.push({
    ok: true,
    text: `Orientation de la photo 2 identifiée (${VIEW_B_HYPOTHESES[chosen.hypothesis].label})${valid.length > 1 ? ', plusieurs orientations possibles : la première est retenue' : ''}`,
  });
  checks.push({ ok: true, text: 'Chaque coin et chaque arête présents une seule fois' });
  checks.push({ ok: true, text: 'Torsion des coins ≡ 0 (mod 3), retournement des arêtes ≡ 0 (mod 2), parités égales' });

  const colorsByClass = classRgb(rgb, labels);
  const faceRgb = {};
  const faceName = {};
  chosen.faceOfClass.forEach((face, c) => {
    faceRgb[face] = colorsByClass[c];
    faceName[face] = names[c];
  });
  return {
    ok: true,
    checks,
    errors: [],
    state: chosen.state,
    hypothesis: chosen.hypothesis,
    labels,
    repaired,
    classRgb: colorsByClass,
    names,
    faceRgb,
    faceName,
    sampleRgb: rgb,
  };
}

function classRgb(rgb, labels) {
  return [0, 1, 2, 3, 4, 5].map((c) => mean(rgb.filter((_, i) => labels[i] === c)).map(Math.round));
}
