// Orientation du cube et contrôles d'avancement de la première couche (face blanche + couronne).
import { FACES, applyMoves } from './cube.js';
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

// --- Marguerite et croix ---

const Y_TURNS = ['', 'y', 'y2', "y'"];
const U_TURNS = ['', 'U', "U'", 'U2'];
const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

// Positions cibles (facette blanche, autre facette) après rotation y*.
const UF = [7, 19];
const DF = [28, 25];
const FR = [23, 12];
// Facette U des emplacements à libérer.
const U_OF = { UR: 5, UF: 7 };

const asMoves = (...tokens) => tokens.flat().filter(Boolean);

// Rotation y la plus courte qui amène la pièce (blanc, autre) sur l'une des cibles [k, l] (dans un ordre quelconque).
function bringTo(state, white, other, target) {
  for (const y of Y_TURNS) {
    const s = applyMoves(state, asMoves(y));
    const [k, l] = target;
    if ((s[k] === white && s[l] === other) || (s[k] === other && s[l] === white)) return { y, state: s };
  }
  throw new Error('Arête introuvable.');
}

// Tour de U le plus court qui place en X une arête qui n'est pas un pétale.
function free(state, white, slot) {
  for (const u of U_TURNS) {
    const s = applyMoves(state, asMoves(u));
    if (s[U_OF[slot]] !== white) return { u, state: s };
  }
  throw new Error(`Impossible de libérer ${slot}.`);
}

// Première arête blanche hors marguerite, dans l'ordre de EDGE_FACELETS.
function nextEdge(state, white) {
  return EDGE_FACELETS.findIndex(([a, b], i) => (state[a] === white && i >= 4) || state[b] === white);
}

// Mouvements d'un cas de marguerite, à partir de l'état déjà tourné par y*.
function daisyMoves(s, white, cas) {
  switch (cas) {
    case 'arete-haut-retournee': {
      const f = applyMoves(s, ['F']);
      const { u, state: t } = free(f, white, 'UR');
      return { moves: asMoves('F', asMoves(u), 'R'), state: applyMoves(t, ['R']) };
    }
    case 'arete-milieu-blanc-devant': {
      const { u, state: t } = free(s, white, 'UR');
      return { moves: asMoves(asMoves(u), 'R'), state: applyMoves(t, ['R']) };
    }
    case 'arete-milieu-blanc-droite': {
      const { u, state: t } = free(s, white, 'UF');
      return { moves: asMoves(asMoves(u), "F'"), state: applyMoves(t, ["F'"]) };
    }
    case 'arete-bas-blanc-dessous': {
      const { u, state: t } = free(s, white, 'UF');
      return { moves: asMoves(asMoves(u), 'F2'), state: applyMoves(t, ['F2']) };
    }
    case 'arete-bas-blanc-cote': {
      const { u: u1, state: t1 } = free(s, white, 'UF');
      const t2 = applyMoves(t1, ["F'"]);
      const { u: u2, state: t3 } = free(t2, white, 'UR');
      return { moves: asMoves(asMoves(u1), "F'", asMoves(u2), 'R'), state: applyMoves(t3, ['R']) };
    }
  }
  throw new Error(`Cas inconnu : ${cas}.`);
}

// Marguerite (arêtes blanches autour du centre du haut, blanc vers le haut), puis croix blanche en bas.
export function solveCross(state, white) {
  if (crossDone(state, white)) {
    return { steps: [{ etape: 'croix', piece: null, cas: 'croix-faite', moves: [] }], state };
  }
  const steps = [];
  let s = state;

  // Marguerite.
  EDGE_FACELETS.slice(0, 4).forEach(([up, side]) => {
    if (s[up] === white) steps.push({ etape: 'marguerite', piece: [white, s[side]], cas: 'petale-en-place', moves: [] });
  });
  while (!daisyDone(s, white)) {
    const i = nextEdge(s, white);
    const [a, b] = EDGE_FACELETS[i];
    const other = s[a] === white ? s[b] : s[a];
    const target = i < 4 ? UF : i < 8 ? DF : FR;
    const { y, state: r } = bringTo(s, white, other, target);
    let cas;
    if (i < 4) cas = 'arete-haut-retournee';
    else if (i < 8) cas = r[DF[0]] === white ? 'arete-bas-blanc-dessous' : 'arete-bas-blanc-cote';
    else cas = r[FR[0]] === white ? 'arete-milieu-blanc-devant' : 'arete-milieu-blanc-droite';
    const { moves, state: next } = daisyMoves(r, white, cas);
    steps.push({ etape: 'marguerite', piece: [white, other], cas, moves: asMoves(y, moves) });
    s = next;
  }

  // Croix : chaque pétale descend sous le centre de sa couleur.
  const sides = FACES.filter((c) => c !== white && c !== OPPOSITE[white]);
  for (const c of sides) {
    const y = Y_TURNS.find((t) => applyMoves(s, asMoves(t))[22] === c);
    const t = applyMoves(s, asMoves(y));
    const u = U_TURNS.find((v) => {
      const w = applyMoves(t, asMoves(v));
      return w[UF[0]] === white && w[UF[1]] === c;
    });
    const moves = asMoves(y, u, 'F2');
    s = applyMoves(s, moves);
    steps.push({ etape: 'croix', piece: [white, c], cas: 'petale-descendre', moves });
  }
  return { steps, state: s };
}
