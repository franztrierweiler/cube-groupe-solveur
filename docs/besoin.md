# Cadrage du besoin

Synthèse de la discussion exploratoire « Résolution Mathématique » (claude.ai).

## Objectif

Application déterministe qui résout un Rubik's cube mélangé à partir de deux photographies prises avec la caméra de l'appareil qui l'exécute : celle du téléphone sur un téléphone, la webcam sur un PC. Chaque photo est prise face à un sommet ; les deux sommets sont opposés. Chaque photo montre 3 faces : les 54 facettes sont vues chacune exactement une fois.

L'application est écrite en JavaScript.

## Chaîne de traitement

| Étape | Rôle | Technique |
|---|---|---|
| 1. Acquisition | 2 images : sommet A, puis sommet opposé | Gabarit hexagonal affiché à l'écran (recommandé) |
| 2. Géométrie | Isoler les 3 faces de chaque image | Repérer le sommet central (Y), puis une homographie par face vers un carré 3×3 |
| 3. Échantillonnage | 1 couleur par facette | Médiane sur le centre de chaque case, en espace Lab |
| 4. Classification | 54 couleurs → 6 classes | Assignation sous contrainte (voir ci-dessous) |
| 5. Reconstruction | Faces → état du cube | Recalage de l'orientation entre les 2 vues |
| 6. Validation | L'état est-il physiquement possible ? | Invariants du groupe du cube |
| 7. Résolution | Suite de mouvements | Kociemba (deux phases) |

Le risque principal est la vision, en particulier la classification des couleurs. La validation et la résolution sont simples.

### Classification des couleurs

Les confusions classiques sont rouge/orange et blanc/jaune sous éclairage chaud. Un seuillage HSV naïf ne suffit pas. On exploite les contraintes :

- les 6 centres sont fixes et servent de référence de couleur pour leur face ;
- chaque couleur apparaît exactement 9 fois : on résout une assignation à cardinalités imposées (matrice 54 × 54, chaque centre dupliqué 9 fois) ;
- la balance des blancs est corrigée à partir de la face blanche détectée.

### Orientation de la seconde vue

Pour passer d'un sommet au sommet opposé, l'utilisateur peut tourner le cube de 3 façons, qui diffèrent d'une rotation de 120° autour de la grande diagonale. Deux options :

- imposer un geste (par exemple « retourner de 180° autour de l'axe vertical ») ;
- tester les 3 hypothèses et garder celle qui donne un cube valide ; en pratique, une seule passe la validation.

### Validation

Un état est valide si :

- chacun des 8 coins et des 12 arêtes existe une seule fois ;
- la somme des torsions des coins vaut 0 mod 3 ;
- la somme des retournements des arêtes vaut 0 mod 2 ;
- les permutations des coins et des arêtes ont la même parité.

En cas d'échec, une recherche combinatoire porte sur les k facettes les moins sûres (deuxième classe la plus probable) jusqu'à l'état valide le plus vraisemblable. Le résultat reste déterministe pour une même entrée.

## Résolution

- **Kociemba (deux phases)** : retenu. Environ 20 mouvements, quelques millisecondes à quelques centaines.
- **Korf** : écarté. Solution optimale, mais plusieurs Go de tables, irréaliste sur téléphone.
- **Thistlethwaite** : pédagogique, plus de mouvements.

Bibliothèques JavaScript candidates :

| Bibliothèque | Initialisation | Résolution |
|---|---|---|
| min2phase (Chen Shuang, paquet `cubing`) | Plus rapide que cubejs ; utilise des Web Workers | — |
| cubejs | 4 à 5 s sur ordinateur | 0,01 à 0,4 s, rarement 2 s ; ≤ 22 mouvements |
| cube-solver (torjusti) | ≈ 2 s | ≈ 100 ms en moyenne |

## Restitution de la solution

L'écran explique en détail ce que l'utilisateur doit faire :

- avant le premier mouvement, l'écran indique comment tenir le cube, repéré par ses centres (par exemple « centre blanc en haut, centre vert devant »). Les mouvements sont relatifs à cette orientation, qui doit rester fixe pendant toute la résolution ;
- les mouvements sont présentés un par un, dans l'ordre, chacun avec sa notation (R, U', F2…) et une description de la face à tourner et du sens ;
- l'utilisateur sait à tout moment où il en est dans la séquence (mouvement courant, nombre restant) ;
- une voix de synthèse annonce chaque étape à réaliser (prise en main du cube, puis chaque mouvement, par exemple « face droite, demi-tour »). Technique pressentie : API Web Speech (`speechSynthesis`), disponible dans les navigateurs sans dépendance.

L'écran fournit aussi une explication mathématique simple de la méthode :

- accessible sans connaissances préalables en théorie des groupes ;
- liée à la solution affichée : par exemple, avec Kociemba, indiquer où se termine la phase 1 (le cube entre dans le sous-groupe H) et ce que range la phase 2.

Une solution Kociemba est courte mais n'a pas de structure intuitive pour un humain, contrairement à une méthode par couches. L'explication porte donc sur le principe des deux phases, pas sur le rôle de chaque mouvement.

## Versions

### V1 : solution Kociemba

- Résolution par Kociemba (deux phases), environ 20 mouvements.
- Mouvements présentés un par un, comme décrit ci-dessus.
- Explication mathématique simple du principe des deux phases, avec la frontière entre phase 1 et phase 2 repérée dans la séquence.

### V2 : solution didactique

- Ajout d'une méthode par couches (méthode débutant) : croix, coins de la 1ʳᵉ couche, 2ᵉ couche, puis dernière couche en 4 sous-étapes. Solution de 100 à 150 mouvements.
- Chaque étape a un objectif visible sur le cube et est expliquée : ce qu'elle range et pourquoi l'algorithme utilisé ne défait pas ce qui est déjà en place (commutateurs et conjugués).
- Kociemba reste disponible comme mode rapide.

Piste au-delà de la V2 : CFOP, méthode utilisée par la plupart des champions, comme niveau intermédiaire.

## Performance

Objectif : solution affichée en moins d'une demi-seconde après la seconde photo, dans le cas courant.

| Étape | Ordre de grandeur sur téléphone |
|---|---|
| Géométrie | ≈ 0 à quelques dizaines de ms (quasi nul avec gabarit) |
| Échantillonnage | < 5 ms |
| Classification | < 5 ms |
| Validation | < 1 ms |
| Recherche si couleurs ambiguës | 1 à 50 ms |
| Résolution Kociemba | 10 à 400 ms en général |
| Initialisation des tables | 2 à 5 s sur ordinateur, plus sur téléphone |

L'initialisation doit sortir du chemin critique :

- la lancer dans un Web Worker dès l'ouverture de l'application, le temps de prise des photos (5 à 15 s) la couvre ;
- ou embarquer des tables précalculées, mises en cache (IndexedDB) ;
- borner la recherche : accepter la première solution de 22 mouvements au plus.

OpenCV.js est écarté tant que la prise de vue est guidée : plusieurs Mo de WASM pour un gain nul.

## Questions ouvertes

- Mode de capture : guidée en direct avec gabarit, ou photos libres. Ce choix conditionne la difficulté de l'étape 2.
- Orientation de la seconde vue : geste imposé ou test des 3 hypothèses.
- Choix du solveur : min2phase, cubejs ou cube-solver. Le solveur retenu doit indiquer la frontière entre les deux phases.
- Forme de la présentation des mouvements : schéma fixe, animation 3D du cube, ou les deux.
- V2 : solveur par couches existant ou développé dans le projet.
- Passage à l'étape suivante : appui sur un bouton, commande vocale, rythme automatique, ou détection du mouvement par la caméra. Les mains de l'utilisateur tiennent le cube, ce qui gêne l'appui sur un bouton.

## Rappels mathématiques

- Les mouvements engendrent un groupe G. Résoudre un état g revient à trouver un mot en générateurs égal à g⁻¹.
- Un état se décrit par la permutation des coins (S₈) et leurs torsions (ℤ₃), la permutation des arêtes (S₁₂) et leurs retournements (ℤ₂).
- |G| = 8! · 3⁷ · 12! · 2¹¹ / 2 ≈ 4,3 × 10¹⁹. Un cube remonté au hasard n'a qu'une chance sur 12 d'être soluble.
- Kociemba passe par le sous-groupe H = ⟨U, D, R², L², F², B²⟩ : phase 1 amène l'état dans H, phase 2 le résout dans H. Chaque phase est une recherche IDA* guidée par des tables d'élagage.
- Le diamètre du graphe de Cayley (« nombre de Dieu ») vaut 20 en demi-tours, 26 en quarts de tour.
