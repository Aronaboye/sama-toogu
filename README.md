# Stade Abdoulaye Wade et Dakar Arena en 3D

Par Arona Boye. Vois ta place avant d'acheter ton billet, dans les deux grandes enceintes de Diamniadio, au Sénégal.

![La maquette du stade, toit ouvert](docs/images/maquette.jpg)

> Projet indépendant, sans lien avec les gestionnaires des deux lieux. Les matchs, le concert, les prix et les places occupées sont fictifs. Aucun billet n'est vendu.

## Ce qu'on peut faire
- Ouvrir la maquette 3D, survoler les blocs et voir leur prix.
- Entrer dans un bloc, choisir un siège, puis regarder autour de soi depuis cette place.
- **Savoir si la place est au soleil ou à l'ombre pendant le match**, avec la vraie position du soleil à Diamniadio.
- Faire passer l'heure, de l'après-midi à la nuit, et remplir les tribunes.
- Passer en mode concert : scène, écrans, faisceaux et foule, avec la distance de chaque place à la scène.
- Comparer les gradins avec la loge, ou avec la fosse pendant le concert.
- Obtenir un billet de démonstration : son QR code rouvre la vue depuis le siège.

| Depuis la place | La nuit | Dakar Arena | Le concert |
|---|---|---|---|
| ![](docs/images/place.jpg) | ![](docs/images/nuit.jpg) | ![](docs/images/arena.jpg) | ![](docs/images/concert.jpg) |

## Lancer
Il faut Node 22 ou plus récent.

```bash
npm install
npm run dev     # http://localhost:4330
npm test        # soleil et géométrie
npm run build
```

## Ce qui est fidèle, ce qui ne l'est pas
| Élément | Origine |
|---|---|
| Orientation du stade | Mesurée sur les données [OpenStreetMap](https://www.openstreetmap.org/copyright) (© contributeurs OpenStreetMap, ODbL) |
| Couleurs des sièges, mots « DOUZIEME GAINDE » | Relevés sur des photos publiques |
| Capacité | 50 000 et 15 000 places annoncées ; la maquette en dessine 49 572 et 14 996 |
| Dimensions des gradins, hauteur du toit | Estimées : l'heure de passage à l'ombre est donc une approximation |
| Découpage et numéros des blocs, rangs, places | Inventés |
| Loge, scène de concert et fosse | Inventées |

## Organisation
| Fichier | Rôle |
|---|---|
| `src/trace.ts` | Contour d'une enceinte et surfaces balayées le long de ce contour |
| `src/gradins.ts` | Blocs, sièges, sorties, public |
| `src/lieux.ts` | Les deux lieux : toit, façade, terrain |
| `src/concert.ts` | Scène, écrans, faisceaux, foule et téléphones |
| `src/soleil.ts` | Position du soleil, ombre à une place |
| `src/scene.ts` | Caméra, ciel, lumière |
| `src/main.ts` | Interface et interactions |
| `outils/film.mjs` | Filme la démo image par image (Chrome et ffmpeg) |
| `outils/courts.mjs` | Tourne les vidéos courtes, une idée chacune |

Tout est modélisé en code avec [Three.js](https://threejs.org), sans fichier 3D.

## Licence
[MIT](LICENSE). Police Hanken Grotesk sous licence OFL. Règles d'interface : [DESIGN.md](DESIGN.md).
