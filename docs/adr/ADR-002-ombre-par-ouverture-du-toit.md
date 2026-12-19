# ADR-002 : calculer l'ombre par l'ouverture du toit

**Statut** : accepté (2026-12-19)

## Contexte
On veut dire, pour une place, jusqu'à quelle heure elle est au soleil, et le dire pour tous les blocs au chargement.

## Décision
Une place est au soleil si le rayon vers le soleil traverse l'ouverture du toit. Le calcul est testé ; l'ombre dessinée à l'écran utilise les mêmes dimensions de toit.

## Options rejetées
- **Lancer de rayons sur toute la maquette** : trop lent pour des milliers de places et plusieurs heures.
- **Lire l'ombre dessinée par la carte graphique** : ne donne qu'un instant, et dépend de la résolution.

## Conséquences
La lumière qui passe à travers la façade ajourée ou la couronne translucide est ignorée. Les dimensions du toit sont estimées : l'heure affichée est une approximation. Des plans officiels la rendraient fiable.

## Fichiers concernés
`src/soleil.ts`, `src/lieux.ts`, `tests/soleil.test.ts`
