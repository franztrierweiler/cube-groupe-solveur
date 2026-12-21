// Textes affichés et prononcés : description des mouvements, prise en main, explication mathématique.
import { parseMove } from './cube.js';

export const FACE_LABEL = {
  U: 'face du haut',
  D: 'face du bas',
  F: 'face avant',
  B: 'face arrière',
  R: 'face droite',
  L: 'face gauche',
};

const capitalize = (s) => s[0].toUpperCase() + s.slice(1);

// Rotations du cube entier : la face qui vient devant (x, y), ou qui monte en haut (z).
const ROTATION_EFFECT = {
  y: { 1: 'la face droite vient devant', 3: 'la face gauche vient devant', 2: 'la face arrière vient devant' },
  x: { 1: 'la face du bas vient devant', 3: 'la face du haut vient devant', 2: 'la face arrière vient devant' },
  z: { 1: 'la face gauche monte en haut', 3: 'la face droite monte en haut', 2: 'la face du bas monte en haut' },
};

export function describeMove(token) {
  const { face, turns } = parseMove(token);
  if (ROTATION_EFFECT[face]) {
    const effet = ROTATION_EFFECT[face][turns];
    return {
      short: `Rotation du cube entier : ${effet}`,
      long: `Tournez le cube entier, sans changer sa disposition : ${effet}.`,
    };
  }
  const label = FACE_LABEL[face];
  if (turns === 2) {
    return { short: `${capitalize(label)}, demi-tour`, long: `Tournez la ${label} d'un demi-tour (le sens n'a pas d'importance).` };
  }
  const sens = turns === 1 ? 'dans le sens des aiguilles d’une montre' : 'dans le sens inverse des aiguilles d’une montre';
  return {
    short: `${capitalize(label)}, quart de tour ${turns === 1 ? 'horaire' : 'antihoraire'}`,
    long: `Tournez la ${label} d'un quart de tour ${sens}, en regardant cette face bien en face.`,
  };
}

export function holdingText(faceName) {
  return `Tenez le cube avec le centre ${faceName.U} en haut et le centre ${faceName.F} face à vous, comme sur la photo 1. Gardez cette orientation jusqu'à la fin.`;
}

export function mathExplanationHtml({ total, phase1, phase2 }) {
  return `
<p><strong>Le cube est un groupe.</strong> Les manipulations du cube s'enchaînent, chacune s'annule en la rejouant à l'envers, et « ne rien faire » en est une aussi. Ces trois propriétés font de l'ensemble des manipulations un <em>groupe</em>, au sens mathématique. L'état de votre cube est le résultat d'une manipulation inconnue <var>g</var>. Le résoudre, c'est trouver une suite de mouvements égale à son inverse <var>g</var>⁻¹.</p>
<p><strong>Trop d'états pour tout essayer.</strong> Le cube compte environ 4,3 × 10¹⁹ états, soit 43 milliards de milliards. Les parcourir un à un est hors de portée de tout ordinateur. L'algorithme de Kociemba découpe le problème en deux parties plus petites.</p>
<p><strong>Phase 1 (${phase1} mouvement${phase1 > 1 ? 's' : ''}).</strong> Elle amène le cube dans un <em>sous-groupe</em> H : un ensemble d'états où toutes les pièces sont bien orientées et où les 4 arêtes de la couronne du milieu sont dans cette couronne. À la fin de la phase 1, le cube paraît encore mélangé, mais il est « rangé » d'une façon invisible à l'œil. Il y a environ 2,2 milliards de façons d'être hors de H : la phase 1 ne regarde que cela.</p>
<p><strong>Phase 2 (${phase2} mouvement${phase2 > 1 ? 's' : ''}).</strong> Elle n'utilise que les quarts de tour du haut et du bas (U, D) et des demi-tours des autres faces (R2, L2, F2, B2). Ces mouvements ne désorientent jamais une pièce : le cube reste dans H. Il ne reste qu'à remettre chaque pièce à sa place, parmi environ 19,5 milliards d'états.</p>
<p><strong>Résultat.</strong> Deux recherches de quelques milliards d'états, guidées par des tables précalculées, remplacent une recherche impossible. La solution compte ici ${total} mouvement${total > 1 ? 's' : ''}. Tout cube se résout en 20 mouvements au plus (« nombre de Dieu », démontré en 2010).</p>
<p><strong>Pourquoi l'application a pu vérifier vos photos.</strong> Tous les assemblages de couleurs ne sont pas atteignables. Trois lois de conservation s'appliquent : la somme des torsions des coins vaut 0 modulo 3, la somme des retournements des arêtes vaut 0 modulo 2, et les permutations des coins et des arêtes ont la même parité. Un cube démonté puis remonté au hasard n'a qu'une chance sur 12 de les respecter.</p>`;
}
