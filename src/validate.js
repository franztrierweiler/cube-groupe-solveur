// Passage facettes → cubies et contrôle des invariants du groupe du cube.
import { FACES } from './cube.js';

const at = (face, n) => FACES.indexOf(face) * 9 + n - 1;

// Facettes de chaque emplacement de coin, la facette U ou D en premier (numérotation de Kociemba).
export const CORNER_FACELETS = [
  [at('U', 9), at('R', 1), at('F', 3)],
  [at('U', 7), at('F', 1), at('L', 3)],
  [at('U', 1), at('L', 1), at('B', 3)],
  [at('U', 3), at('B', 1), at('R', 3)],
  [at('D', 3), at('F', 9), at('R', 7)],
  [at('D', 1), at('L', 9), at('F', 7)],
  [at('D', 7), at('B', 9), at('L', 7)],
  [at('D', 9), at('R', 9), at('B', 7)],
];
export const CORNER_COLORS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];

export const EDGE_FACELETS = [
  [at('U', 6), at('R', 2)],
  [at('U', 8), at('F', 2)],
  [at('U', 4), at('L', 2)],
  [at('U', 2), at('B', 2)],
  [at('D', 6), at('R', 8)],
  [at('D', 2), at('F', 8)],
  [at('D', 4), at('L', 8)],
  [at('D', 8), at('B', 8)],
  [at('F', 6), at('R', 4)],
  [at('F', 4), at('L', 6)],
  [at('B', 6), at('L', 4)],
  [at('B', 4), at('R', 6)],
];
export const EDGE_COLORS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

function parity(perm) {
  let inversions = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) inversions++;
  }
  return inversions % 2;
}

// nameOf traduit une lettre de face en nom de couleur, pour les messages.
export function validate(state, nameOf = (letter) => letter) {
  const piece = (letters) => [...letters].map(nameOf).join('-');
  if (!/^[URFDLB]{54}$/.test(state)) return { ok: false, errors: ['État illisible.'] };

  const errors = [];
  for (const face of FACES) {
    const count = [...state].filter((c) => c === face).length;
    if (count !== 9) errors.push(`La couleur ${nameOf(face)} apparaît ${count} fois au lieu de 9.`);
  }
  FACES.forEach((face, f) => {
    if (state[9 * f + 4] !== face) errors.push('Les centres sont incohérents.');
  });

  const cp = [];
  const co = [];
  CORNER_FACELETS.forEach((facelets, i) => {
    const cols = facelets.map((k) => state[k]);
    const ori = cols.findIndex((c) => c === 'U' || c === 'D');
    const j =
      cols.filter((c) => c === 'U' || c === 'D').length !== 1
        ? -1
        : CORNER_COLORS.findIndex(
            (cc) => cc[0] === cols[ori] && cc[1] === cols[(ori + 1) % 3] && cc[2] === cols[(ori + 2) % 3],
          );
    if (j < 0) errors.push(`Coin impossible : ${piece(cols.join(''))}.`);
    cp[i] = j;
    co[i] = ori;
  });

  const ep = [];
  const eo = [];
  EDGE_FACELETS.forEach(([k0, k1], i) => {
    const a = state[k0];
    const b = state[k1];
    let j = EDGE_COLORS.findIndex((ec) => ec[0] === a && ec[1] === b);
    eo[i] = 0;
    if (j < 0) {
      j = EDGE_COLORS.findIndex((ec) => ec[0] === b && ec[1] === a);
      eo[i] = 1;
    }
    if (j < 0) errors.push(`Arête impossible : ${piece(a + b)}.`);
    ep[i] = j;
  });

  CORNER_COLORS.forEach((name, j) => {
    const n = cp.filter((x) => x === j).length;
    if (n > 1) errors.push(`Le coin ${piece(name)} apparaît ${n} fois.`);
    if (n === 0) errors.push(`Le coin ${piece(name)} est absent.`);
  });
  EDGE_COLORS.forEach((name, j) => {
    const n = ep.filter((x) => x === j).length;
    if (n > 1) errors.push(`L'arête ${piece(name)} apparaît ${n} fois.`);
    if (n === 0) errors.push(`L'arête ${piece(name)} est absente.`);
  });
  if (errors.length) return { ok: false, errors };

  const twist = co.reduce((s, x) => s + x, 0) % 3;
  if (twist) errors.push(`Torsion des coins : la somme vaut ${twist} (mod 3) au lieu de 0. Un coin est vrillé.`);
  const flip = eo.reduce((s, x) => s + x, 0) % 2;
  if (flip) errors.push('Retournement des arêtes : la somme vaut 1 (mod 2) au lieu de 0. Une arête est retournée.');
  if (parity(cp) !== parity(ep)) {
    errors.push('Parité : les permutations des coins et des arêtes n’ont pas la même parité. Deux pièces sont échangées.');
  }
  return { ok: errors.length === 0, errors, cubie: { cp, co, ep, eo } };
}
