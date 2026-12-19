# ADR-003 : rester une démo clairement non officielle

**Statut** : accepté (2026-12-19)

## Contexte
La démo montre des lieux réels et produit une image de billet, partagée sur les réseaux sociaux.

## Décision
Matchs, prix et occupation sont fictifs. La mention « Projet indépendant, non officiel » est toujours à l'écran, « Démo, sans valeur » est imprimé sur le billet. Aucun paiement, aucun compte, aucune donnée collectée.

## Options rejetées
- **Simuler un paiement mobile money** : ressemblerait à une vraie billetterie.
- **Logos officiels** : pas d'autorisation.

## Conséquences
Une vraie billetterie demanderait l'accord des gestionnaires des lieux.

## Fichiers concernés
`index.html`, `src/billet.ts`, `src/lieux.ts`
