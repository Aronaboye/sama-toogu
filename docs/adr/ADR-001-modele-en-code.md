# ADR-001 : modéliser les lieux en code, sans fichier 3D

**Statut** : accepté (2026-12-19)

## Contexte
Chaque siège doit avoir un bloc, un rang, un numéro et une vue. Il y en a près de 50 000.

## Décision
Les gradins sont générés à partir d'un contour et de quelques dimensions. Les sièges sont des instances : deux plans de loin, une coque arrondie de près.

## Options rejetées
- **Modèle Blender exporté en .glb** : les sièges n'auraient pas d'identité, le fichier serait lourd et chaque correction demanderait un nouvel export.
- **Images précalculées pour chaque place** : pas de regard libre ni d'heure réglable.

## Conséquences
Ajouter un lieu revient à décrire son contour, ses niveaux et ses couleurs. Les formes très irrégulières demanderaient d'étendre `trace.ts`.

## Fichiers concernés
`src/trace.ts`, `src/gradins.ts`, `src/lieux.ts`
