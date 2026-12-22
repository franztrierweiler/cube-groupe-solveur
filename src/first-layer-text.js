// Textes du parcours guidé « face blanche avec sa couronne » (méthode débutant, blanc en bas).

export const ETAPES = {
  marguerite: {
    titre: 'La marguerite',
    objectif: 'Placer les quatre arêtes blanches autour du centre jaune, blanc vers le haut, comme les pétales d’une fleur.',
  },
  croix: {
    titre: 'La croix blanche',
    objectif: 'Descendre chaque pétale sous le centre de sa couleur pour former une croix blanche sur la face du bas.',
  },
  coins: {
    titre: 'Les coins blancs',
    objectif: 'Placer les quatre coins blancs autour de la croix pour terminer la face blanche et sa couronne. Un seul enchaînement sert à tout : la formule des coins (R U R′ U′). La face droite monte, le haut tourne vers la gauche, la face droite redescend, le haut revient vers la droite.',
  },
};

// Situations : la pièce telle que le cube la montre après la rotation d’amenée.
const CASES = {
  'croix-faite': {
    cas: 'La croix blanche est déjà faite : les quatre arêtes blanches sont en bas, chacune sous le centre de sa couleur.',
    pourquoi: 'Il n’y a rien à faire ici : vous passez directement aux coins.',
  },
  'petale-en-place': {
    cas: 'Cette arête blanche est déjà en haut, blanc vers le haut : c’est déjà un pétale.',
    pourquoi: 'Il n’y a rien à faire. Les mouvements des autres arêtes ne la feront pas redescendre.',
  },
  'arete-haut-retournee': {
    cas: 'L’arête est en haut, devant vous, mais son blanc vous regarde au lieu de regarder vers le haut.',
    pourquoi: 'Il faut la retourner. Elle passe d’abord dans la rangée du milieu, puis la face droite la remonte, blanc vers le haut ; les pétales déjà faits restent en haut.',
  },
  'arete-milieu-blanc-devant': {
    cas: 'L’arête est dans la rangée du milieu, devant vous à droite, et son blanc vous regarde.',
    pourquoi: 'La face droite va la remonter, blanc vers le haut. Si un pétale occupe déjà la place où elle arrive, vous l’écartez d’abord en tournant le haut.',
  },
  'arete-milieu-blanc-droite': {
    cas: 'L’arête est dans la rangée du milieu, devant vous à droite, et son blanc est sur la face droite.',
    pourquoi: 'La face avant va la remonter, blanc vers le haut. Si un pétale occupe déjà la place où elle arrive, vous l’écartez d’abord en tournant le haut.',
  },
  'arete-bas-blanc-dessous': {
    cas: 'L’arête est en bas, devant vous, et son blanc regarde vers le dessous. Même si elle paraît bien placée, elle passe d’abord par la marguerite.',
    pourquoi: 'Un demi-tour de la face avant va la remonter, blanc vers le haut. Si un pétale occupe déjà la place où elle arrive, vous l’écartez d’abord en tournant le haut.',
  },
  'arete-bas-blanc-cote': {
    cas: 'L’arête est en bas, devant vous, et son blanc vous regarde.',
    pourquoi: 'Elle passe d’abord dans la rangée du milieu, à droite, son blanc toujours face à vous ; puis la face droite la remonte, blanc vers le haut. Avant chaque mouvement, un pétale qui serait sur le chemin est écarté en tournant le haut.',
  },
  'petale-descendre': {
    cas: 'Le centre de la couleur de ce pétale est maintenant devant vous. Le pétale doit descendre sous ce centre.',
    pourquoi: 'TOP_PETALE un demi-tour de la face avant le descend, blanc en bas. Les bras de la croix déjà faits ne bougent pas.',
  },
  'coin-en-place': {
    cas: 'Ce coin blanc est déjà dans sa case, blanc en bas, ses deux autres couleurs chacune à côté du centre de sa couleur.',
    pourquoi: 'Il n’y a rien à faire. La formule des coins, utilisée pour les coins suivants, ne le déplace pas.',
  },
  'coin-bas-mal-place': {
    cas: 'Le coin est en bas, devant vous à droite, mais cette case n’est pas la sienne.',
    pourquoi: 'La formule des coins, faite une fois, le sort de cette case et le remonte en haut. En bas, elle ne change que cette case : la croix et les coins déjà placés restent en place.',
  },
  'coin-haut': {
    cas: 'Le coin est en haut. Sa case, en bas, est maintenant devant vous à droite.',
    pourquoi: 'TOP_COIN vous répétez la formule des coins jusqu’à ce qu’il soit dans sa case, blanc en bas. En bas, la formule ne change que cette case : la croix et les autres coins restent en place.',
  },
  'coin-tourne-en-place': {
    cas: 'Le coin est dans sa case, devant vous à droite, mais tourné : son blanc n’est pas en bas.',
    pourquoi: 'Vous répétez la formule des coins jusqu’à ce que le blanc soit en bas. En bas, la formule ne change que cette case : la croix et les autres coins restent en place.',
  },
};

// Début du « pourquoi » des cas où le haut peut tourner : turnTop dit si le solveur l'émet vraiment
// (indéfini : formulation prudente).
const TOP = {
  'petale-descendre': [
    'Vous tournez le haut pour mettre le pétale au-dessus du centre de sa couleur, puis',
    'Le pétale est déjà au-dessus du centre de sa couleur :',
    'Si besoin, vous tournez le haut pour mettre le pétale au-dessus du centre de sa couleur, puis',
  ],
  'coin-haut': [
    'Vous tournez le haut pour mettre le coin juste au-dessus de sa case, puis',
    'Le coin est déjà juste au-dessus de sa case :',
    'Si besoin, vous tournez le haut pour mettre le coin juste au-dessus de sa case, puis',
  ],
};

export function caseText(cas, { turnTop } = {}) {
  const t = CASES[cas];
  if (!t) throw new Error(`Cas inconnu : ${cas}.`);
  const top = TOP[cas];
  if (!top) return t;
  const debut = top[turnTop === true ? 0 : turnTop === false ? 1 : 2];
  return { ...t, pourquoi: t.pourquoi.replace(/^TOP_(PETALE|COIN)/, debut) };
}

// « arête blanc-rouge », « coin blanc-rouge-vert ».
export function pieceName(piece, faceName) {
  return `${piece.length === 3 ? 'coin' : 'arête'} ${piece.map((c) => faceName[c]).join('-')}`;
}

// Où l’amenée place l’arête, selon la situation (marguerite).
const ARETE_OU = {
  'arete-haut-retournee': 'en haut, devant vous',
  'arete-milieu-blanc-devant': 'devant vous, à droite, dans la rangée du milieu',
  'arete-milieu-blanc-droite': 'devant vous, à droite, dans la rangée du milieu',
  'arete-bas-blanc-dessous': 'en bas, devant vous',
  'arete-bas-blanc-cote': 'en bas, devant vous',
};

// Face qui remonte l’arête, selon la situation (marguerite).
const MONTER = {
  'arete-haut-retournee': 'La face droite',
  'arete-milieu-blanc-devant': 'La face droite',
  'arete-bas-blanc-cote': 'La face droite',
  'arete-milieu-blanc-droite': 'La face avant',
  'arete-bas-blanc-dessous': 'Un demi-tour de la face avant',
};

// Les quatre mouvements de la formule des coins.
const FORMULE = {
  sortir: [
    'Montez la face droite d’un quart de tour : PIECE monte avec elle.',
    'Tournez le haut d’un quart de tour vers la gauche : PIECE part avec lui.',
    'Redescendez la face droite d’un quart de tour ; PIECE reste en haut.',
    'Ramenez le haut d’un quart de tour vers la droite : PIECE est maintenant en haut, au-dessus de la case qu’il vient de quitter.',
  ],
  inserer: [
    'Montez la face droite d’un quart de tour.',
    'Tournez le haut d’un quart de tour vers la gauche.',
    'Redescendez la face droite d’un quart de tour.',
    'Ramenez le haut d’un quart de tour vers la droite. Si PIECE n’est pas encore dans sa case, blanc en bas, recommencez la formule.',
  ],
};

const SANS_FACE = 'Tournez le cube entier sur lui-même, blanc toujours en bas,';

function amenerText(etape, piece, centre, cas) {
  if (etape === 'croix') return `${SANS_FACE} pour avoir ${centre} devant vous.`;
  if (etape === 'coins') {
    if (cas === 'coin-haut') return `${SANS_FACE} pour avoir devant vous, à droite et en bas, la case où ira ${piece}.`;
    if (cas === 'coin-bas-mal-place' || cas === 'coin-tourne-en-place') return `${SANS_FACE} pour amener ${piece} devant vous, à droite, en bas.`;
    return `${SANS_FACE} pour amener devant vous, à droite, ${piece} ou la case où il doit aller.`;
  }
  return `${SANS_FACE} pour amener ${piece} ${ARETE_OU[cas] ?? 'devant vous'}.`;
}

// Phrase d’un mouvement selon son rôle. pieceName porte son article (« l’arête blanc-bleu ») ;
// cas, facultatif, précise la phrase quand le rôle seul ne suffit pas.
export function roleText(role, { etape, pieceName: piece = 'la pièce', colorName, indexInFormula = 0, repetition = 1, cas, last = false } = {}) {
  const centre = colorName ? `le centre ${colorName}` : 'le centre de sa couleur';
  switch (role) {
    case 'amener':
      return amenerText(etape, piece, centre, cas);
    case 'liberer':
      return 'Tournez le haut pour écarter un pétale : sinon, le mouvement suivant le ferait descendre.';
    case 'basculer':
      return `La face avant fait passer ${piece} dans la rangée du milieu, à droite ; le blanc reste face à vous.`;
    case 'monter':
      return `${MONTER[cas] ?? 'Cette face'} remonte ${piece} en haut, blanc vers le haut : un pétale de plus.`;
    case 'aligner':
      return `Tournez le haut jusqu’à ce que ${piece} soit juste au-dessus du ${centre.slice(3)}.`;
    case 'poser':
      return `Un demi-tour de la face avant descend ${piece} sous ${centre}, blanc en bas : un bras de la croix de plus.`;
    case 'placer':
      return `Tournez le haut pour mettre ${piece} juste au-dessus de sa case, devant vous à droite.`;
    case 'sortir':
    case 'inserer': {
      const phrase = FORMULE[role][indexInFormula % 4].replaceAll('PIECE', piece);
      const debut = role === 'inserer' && indexInFormula % 4 === 0 && repetition > 1
        ? `Répétition ${repetition} : vous recommencez la formule, jusqu’à ce que le coin soit dans sa case, blanc en bas. `
        : '';
      if (role === 'inserer' && indexInFormula % 4 === 3 && last) {
        return `${phrase.split('. ')[0]}. ${piece[0].toUpperCase()}${piece.slice(1)} est maintenant dans sa case, blanc en bas.`;
      }
      return debut + phrase;
    }
  }
  throw new Error(`Rôle inconnu : ${role}.`);
}

export function holdingLearnText(frontName) {
  return `Tenez le cube avec le centre blanc en bas, le centre jaune en haut et le centre ${frontName} face à vous. Gardez cette prise : les rotations du cube entier vous seront indiquées.`;
}
