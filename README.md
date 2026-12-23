# cube-groupe-solveur

<p align="center"><img src="docs/logo.svg" alt="Cube mélangé vu depuis un sommet" width="160"></p>

Solveur de Rubik's cube à partir de deux photographies d'un cube mélangé.

Chaque photographie est prise face à un sommet du cube et montre trois faces. Les deux sommets photographiés sont opposés : les deux photos couvrent ensemble les six faces. Le programme reconstitue l'état du cube à partir de ces images, puis calcule une séquence de mouvements qui le résout.

## Pile technique

- Application JavaScript pour téléphone et PC, utilisant la caméra de l'appareil (webcam sur PC).
- Reconnaissance des couleurs en espace Lab, par assignation sous contrainte (9 facettes par couleur).
- Validation de l'état par les invariants du groupe du cube.
- V1 : résolution par l'algorithme de Kociemba (deux phases), initialisé dans un Web Worker.
- V2 : méthode par couches, expliquée étape par étape.

Cadrage détaillé et questions ouvertes : [docs/besoin.md](docs/besoin.md).

## Version expérimentale

Application web statique, sans étape de build ni dépendance à installer. Node.js est requis pour le serveur local et les tests.

```sh
npm start        # sert l'application sur http://localhost:8080/
npm test         # tests du modèle, de la validation, de l'analyse et du solveur
```

La caméra ne s'ouvre que sur `localhost` ou en HTTPS. Un téléphone sur le réseau local demande donc un accès HTTPS.

Sans cube sous la main, le bouton « Simuler un Rubik's cube mélangé » fabrique deux photos d'un cube mélangé et déroule toute la chaîne. Le même écran simule des photos invalides : même sommet photographié deux fois, coin vrillé, deux arêtes échangées. L'adresse `http://localhost:8080/?simulation` lance directement une simulation (`?simulation=coin-vrille` pour une erreur).

Le menu propose deux parcours. « Apprendre à résoudre une face, avec couronne » guide pas à pas la réalisation de la face blanche et de sa couronne à partir des deux photos : la marguerite, la croix blanche, puis les coins (`R U R' U'`), avec rotations du cube entier, explication de chaque cas et voix. L'adresse `http://localhost:8080/?apprendre` lance ce parcours sur un cube simulé. « Résoudre un cube entier » (Kociemba) est désactivé dans le menu (« Disponible à Noël ») ; `?simulation` y mène toujours.

Le solveur Kociemba est [cubejs](https://github.com/ldez/cubejs) (licence MIT), copié dans `vendor/cubejs/`.

L'écriture cursive du tableau est la police [Playwrite France Traditionnelle](https://fonts.google.com/specimen/Playwrite+FR+Trad) (licence OFL), copiée dans `vendor/playwrite-fr-trad/`.

Non traité dans cette version : correction de la balance des blancs, image miroir des webcams frontales, photos libres sans gabarit.
