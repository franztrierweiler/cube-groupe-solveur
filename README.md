# cube-groupe-solveur

<p align="center"><img src="docs/logo.svg" alt="Cube mélangé vu depuis un sommet" width="160"></p>

Solveur de Rubik's cube à partir de deux photographies d'un cube mélangé.

Chaque photographie est prise face à un sommet du cube et montre trois faces. Les deux sommets photographiés sont opposés : les deux photos couvrent ensemble les six faces. Le programme reconstitue l'état du cube à partir de ces images, puis calcule une séquence de mouvements qui le résout.

## Pile technique

- Application JavaScript pour téléphone et PC, utilisant la caméra de l'appareil (webcam sur PC).
- Reconnaissance des couleurs en espace Lab, par assignation sous contrainte (9 facettes par couleur).
- Validation de l'état par les invariants du groupe du cube.
- Résolution par l'algorithme de Kociemba (deux phases), initialisé dans un Web Worker.

Cadrage détaillé et questions ouvertes : [docs/besoin.md](docs/besoin.md).
