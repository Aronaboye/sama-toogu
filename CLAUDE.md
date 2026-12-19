# Sama Toogu

Démo 3D « vois ta place avant d'acheter » : Stade Abdoulaye Wade et Dakar Arena. Vite, TypeScript, Three.js, sans framework. Code et textes en français.

- Lancer : `npm run dev` (port 4330). Tests : `npm test`. Captures : `node outils/vue.mjs <dossier>`. Vidéos : `node outils/film.mjs vertical|horizontal`.
- Parcours de contrôle : `node outils/fumee.mjs [adresse]`.
- `?film` fige l'horloge : l'animation n'avance que par `film.image(dt)`.
- La mention « Projet indépendant, non officiel » et « Démo, sans valeur » sur le billet restent toujours visibles.
- Ni logo officiel, ni paiement, ni collecte de données.

## Décisions d'architecture
Voir `docs/adr/`. Les lire avant de changer le rendu, le calcul d'ombre ou d'ajouter un service externe.
