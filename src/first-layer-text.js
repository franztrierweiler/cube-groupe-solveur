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
    objectif: 'Placer les quatre coins blancs autour de la croix pour terminer la face blanche et sa couronne.',
  },
};

const CASES = {
  'croix-faite': {
    cas: 'La croix blanche est déjà faite : ses quatre arêtes sont en bas, chacune sous le centre de sa couleur.',
    pourquoi: 'Il n’y a rien à faire ici : vous passez directement aux coins.',
  },
  'petale-en-place': {
    cas: 'Cette arête blanche est déjà en haut, blanc vers le haut : c’est un pétale.',
    pourquoi: 'Elle reste en haut, blanc vers le haut ; les mouvements suivants ne la feront pas redescendre.',
  },
  'arete-haut-retournee': {
    cas: 'L’arête blanche est en haut devant, mais le blanc regarde vers vous au lieu du haut.',
    pourquoi: 'F la met dans la couche du milieu, à droite, blanc face à vous ; si besoin, un tour de U éloigne un pétale de la place en haut à droite ; R la remonte blanc vers le haut sans faire tomber les autres pétales.',
  },
  'arete-milieu-blanc-devant': {
    cas: 'L’arête blanche est dans la couche du milieu, à droite, avec le blanc face à vous.',
    pourquoi: 'Si besoin, un tour de U libère la place en haut à droite ; R monte alors l’arête blanc vers le haut sans faire tomber les pétales déjà placés.',
  },
  'arete-milieu-blanc-droite': {
    cas: 'L’arête blanche est dans la couche du milieu, à droite, avec le blanc sur la face droite.',
    pourquoi: 'Si besoin, un tour de U libère la place en haut devant ; F′ monte alors l’arête blanc vers le haut sans faire tomber les pétales déjà placés.',
  },
  'arete-bas-blanc-dessous': {
    cas: 'L’arête blanche est en bas devant, avec le blanc vers le dessous, même si elle est déjà sous son centre : la méthode passe toujours par la marguerite.',
    pourquoi: 'Si besoin, un tour de U libère la place en haut devant ; F2 remonte l’arête blanc vers le haut sans faire tomber les pétales déjà placés.',
  },
  'arete-bas-blanc-cote': {
    cas: 'L’arête blanche est en bas devant, avec le blanc face à vous.',
    pourquoi: 'F′ la met dans la couche du milieu, à droite : le blanc reste face à vous ; R la remonte ensuite. Si besoin, un tour de U libère d’abord la place visée pour ne pas faire tomber un pétale.',
  },
  'petale-descendre': {
    cas: 'Ce pétale doit descendre sous le centre de sa couleur.',
    pourquoi: 'Tournez le cube pour avoir le centre de sa couleur devant, puis le haut jusqu’à ce que l’autre couleur du pétale touche son centre ; F2 le pose alors en bas sans toucher aux autres arêtes de la croix.',
  },
  'coin-en-place': {
    cas: 'Ce coin blanc est déjà à sa place, blanc vers le bas, ses deux autres couleurs contre leurs centres.',
    pourquoi: 'Il n’y a rien à faire : les mouvements des coins suivants ne le défont pas.',
  },
  'coin-bas-mal-place': {
    cas: 'Ce coin blanc est en bas, mais dans la case d’un autre coin.',
    pourquoi: 'Mettez-le devant à droite ; R U R′ U′ le remonte en haut. Dans la couche du bas, cette formule ne touche qu’à la case avant-droite : la croix et les coins déjà placés restent en place.',
  },
  'coin-haut': {
    cas: 'Ce coin blanc est en haut. Tournez le cube pour avoir ses deux couleurs devant et à droite, puis tournez le haut pour mettre le coin juste au-dessus de sa case.',
    pourquoi: 'Répétez R U R′ U′ jusqu’à ce que le coin soit en place, blanc en bas. Dans la couche du bas, cette formule ne touche qu’à la case avant-droite : la croix et les coins déjà placés restent en place.',
  },
  'coin-tourne-en-place': {
    cas: 'Ce coin blanc est dans sa case, mais tourné : le blanc n’est pas en bas.',
    pourquoi: 'Mettez-le devant à droite et répétez R U R′ U′ jusqu’à ce que le blanc soit en bas. Dans la couche du bas, cette formule ne touche qu’à la case avant-droite : la croix et les autres coins restent en place.',
  },
};

export function caseText(cas) {
  const t = CASES[cas];
  if (!t) throw new Error(`Cas inconnu : ${cas}.`);
  return t;
}

// « arête blanc-rouge », « coin blanc-rouge-vert ».
export function pieceName(piece, faceName) {
  return `${piece.length === 3 ? 'coin' : 'arête'} ${piece.map((c) => faceName[c]).join('-')}`;
}

export function holdingLearnText(frontName) {
  return `Tenez le cube avec le centre blanc en bas, le centre jaune en haut et le centre ${frontName} face à vous. Gardez cette prise : les rotations du cube entier vous seront indiquées.`;
}
