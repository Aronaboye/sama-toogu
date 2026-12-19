# ADR-004 : interface inspirée de Tesla, sans logo ni joueurs

**Statut** : accepté (2026-12-19)

## Contexte
La première interface (cartes blanches arrondies et flottantes, vert partout, logo) ressemblait à un design généré. Arona a demandé un design system pris sur getdesign.md, son nom à la place du logo et un terrain vide.

## Décision
Suivre les règles décrites pour Tesla : l'image occupe tout l'écran, une seule couleur d'action, rayon de 4 px, deux graisses, aucune ombre. Les valeurs sont dans `DESIGN.md`. La mention de l'ADR-003 devient « Démo non officielle, matchs et prix fictifs ».

## Options rejetées
- **Apple** : boutons en pilule et grands textes, plus lourds par-dessus une scène 3D.
- **Nike** : très gros titres en capitales, faits pour des pages éditoriales.
- **Police, logo ou nom de Tesla** : propriétaires. On reprend des règles, pas une marque.

## Conséquences
Hanken Grotesk (libre) remplace Universal Sans. Toute nouvelle couleur vive dans l'interface est à éviter.

## Fichiers concernés
`DESIGN.md`, `index.html`, `src/style.css`, `src/billet.ts`, `src/scene.ts`
