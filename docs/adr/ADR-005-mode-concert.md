# ADR-005 : ajouter un concert dans le même stade

Statut : accepté, 2026-12-19

## Contexte
Un concert montre mieux qu'un match pourquoi la place compte : selon le siège, on voit la scène de face, de loin ou de dos.

## Décision
Le concert est un troisième lieu, construit par `stade(true)`. Il réutilise les gradins et remplace l'information « ombre ou soleil » par la distance à la scène. La loge et la fosse sont des « places à part » : un seul point de vue, sans passer par un bloc. Les effets lumineux sont des cônes additifs et trois projecteurs sans ombre portée.

## Options rejetées
- Un dépôt séparé : deux copies des gradins à entretenir.
- Un vrai éclairage volumétrique : trop lourd sur téléphone.
- Un artiste ou une affiche réels : droit à l'image, et confusion avec un vrai événement.

## Conséquences
Le public est recréé à chaque changement de place pendant le concert, ce qui coûte un court instant. Le concert est plus lourd que le match : le vérifier sur téléphone.

## Fichiers concernés
`src/concert.ts`, `src/lieux.ts`, `src/scene.ts`, `src/main.ts`
