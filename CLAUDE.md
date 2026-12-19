# Stade Abdoulaye Wade et Dakar Arena en 3D (dépôt sama-toogu)

Démo 3D « vois ta place avant d'acheter » : Stade Abdoulaye Wade et Dakar Arena. Vite, TypeScript, Three.js, sans framework. Code et textes en français.

- Lancer : `npm run dev` (port 4330). Tests : `npm test`. Captures : `node outils/vue.mjs <dossier>`. Vidéos : `node outils/film.mjs vertical|horizontal`.
- Vidéos courtes : `node outils/courts.mjs vertical|horizontal [scénario…]`. Une idée et un titre fixe par vidéo.
- Parcours de contrôle : `node outils/fumee.mjs [adresse]`.
- `?film` fige l'horloge : l'animation n'avance que par `film.image(dt)`.
- La mention « Démo non officielle, événements et prix fictifs » et « Démo, sans valeur » sur le billet restent toujours visibles.
- Interface : suivre `DESIGN.md`. Aucun logo : seul le nom « Arona Boye » signe la page. Pas de joueurs sur le terrain, ni d'artiste sur la scène.
- Ni logo officiel, ni paiement, ni collecte de données.

## Décisions d'architecture
Voir `docs/adr/`. Les lire avant de changer le rendu, le calcul d'ombre ou d'ajouter un service externe.
