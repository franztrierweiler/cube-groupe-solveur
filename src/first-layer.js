// Orientation du cube et contrôles d'avancement de la première couche (face blanche + couronne).
import { applyMoves } from './cube.js';
import { CORNER_FACELETS, EDGE_FACELETS } from './validate.js';

const PRE = ['', 'x', 'x2', "x'", 'z', "z'"];
const POST = ['', 'y', 'y2', "y'"];

// Centre de la face portant la facette d'indice k.
const centreOf = (state, k) => state[Math.floor(k / 9) * 9 + 4];

// Fait descendre le centre blanc en face D par rotations du cube entier.
export function orientWhiteDown(state, white) {
  for (const pre of PRE) {
    for (const post of POST) {
      const rotation = [pre, post].filter(Boolean);
      const result = applyMoves(state, rotation);
      if (result[31] === white) return { state: result, rotation };
    }
  }
  throw new Error(`Centre ${white} introuvable.`);
}

// Les 4 arêtes blanches sont en couche U, blanc vers le haut.
export function daisyDone(state, white) {
  return EDGE_FACELETS.slice(0, 4).every(([up]) => state[up] === white);
}

// Centre D blanc, 4 arêtes D blanches vers le bas, assorties au centre de leur face latérale.
export function crossDone(state, white) {
  return (
    state[31] === white &&
    EDGE_FACELETS.slice(4, 8).every(([down, side]) => state[down] === white && state[side] === centreOf(state, side))
  );
}

// Coin D d'indice i (4..7) : blanc en bas, autres facettes assorties aux centres voisins.
export function cornerSolved(state, white, i) {
  const [down, a, b] = CORNER_FACELETS[i];
  return state[down] === white && state[a] === centreOf(state, a) && state[b] === centreOf(state, b);
}

export function whiteFaceDone(state, white) {
  return crossDone(state, white) && [4, 5, 6, 7].every((i) => cornerSolved(state, white, i));
}
