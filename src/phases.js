// Repère, dans une solution Kociemba, la frontière entre la phase 1 et la phase 2.
import { applyMove, PHASE2_MOVES } from './cube.js';
import { validate } from './validate.js';

// H = ⟨U, D, R2, L2, F2, B2⟩ : pièces toutes orientées, arêtes de la tranche du milieu dans cette tranche.
export function inSubgroupH({ co, eo, ep }) {
  return co.every((x) => x === 0) && eo.every((x) => x === 0) && [8, 9, 10, 11].every((i) => ep[i] >= 8);
}

// Plus petit indice i tel que l'état après i mouvements est dans H et que la suite n'utilise que des mouvements de H.
export function phaseBoundary(state, moves) {
  const states = [state];
  for (const m of moves) states.push(applyMove(states[states.length - 1], m));
  for (let i = 0; i <= moves.length; i++) {
    if (!moves.slice(i).every((m) => PHASE2_MOVES.has(m))) continue;
    const { cubie } = validate(states[i]);
    if (cubie && inSubgroupH(cubie)) return i;
  }
  return moves.length;
}
