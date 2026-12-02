# Architecture — KADIJA K4000

Canvas 2D, JavaScript classique, une fonction immédiatement invoquée par fichier, namespace `window.KADIJA`. `rules.js` est en plus exportable par `require` pour le test Node. Cet assemblage tient dans une seule boucle de jeu : les fichiers sont séparés pour pouvoir les reprendre un par un, pas pour être écrits en parallèle sans se marcher dessus.

## Ordre de chargement

`util.js`, `config.js`, `rules.js`, `storage.js`, `audio.js`, `voice.js`, `input.js`, `sprites.js`, `world.js`, `cockpit.js`, `game.js`, `main.js`.

## Boucle

`main.js` mesure la fenêtre, choisit le ratio de pixels, pose `K.view` (`w`, `h`, `scale`, `ox`, `oy`, `windBottom` à 62 % de la hauteur, horizon, sol, `unit = (hauteur logique / 720) × 1,7`) puis appelle `requestAnimationFrame`. Le pas de temps est plafonné à 0,05 s. L’onglet caché ne simule pas. Une exception JavaScript est écrite dans `#fault`.

## États

`boot`, `title`, `menu`, `modes`, `records`, `settings`, `brief`, `play`, `pause`, `tally`, `milestone`, `name`, `over`.

Dans `play`, les phases sont `flush`, `hunt`, `success`, `escape`, `taunt`. Dix vagues, puis le décompte. Toutes les dix manches réussies, l’écran MISSION ACCOMPLIE propose de continuer. Le mode D n’a pas de décompte de quota : une vie tombe à chaque vague ratée.

## Règles

`js/rules.js` est la source unique du quota, de la table de points, de la durée, de l’échelle de vitesse, du décor, de l’ellipse et de la boîte de touche. Le test `tests/rules.test.cjs` verrouille notamment un tir lent de manche 1, immédiat, avec deux balles restantes : 500 + 250 + 150 = 900.

La collision est un test point-ellipse. Une cible `hide` près d’un buisson, ou KITT en fumée, n’est plus touchable. Le protecteur et le bouclier absorbent le tir.

## Rendu

`world.js` dessine ciel, collines, sol, arbres, herbes, buissons, nuages et oiseaux. `sprites.js` dessine Michael, KITT, le bouclier, les oiseaux, le viseur, le laser et le logo. `cockpit.js` dessine la planche : voyants, pod gauche, écran CRT, volant au moyeu K, colonnes du module vocal, radar, munitions, barres et alertes. Le module vocal suit `voice.energy()`.

Le pare-brise est clipé. Le cockpit est dessiné ensuite, puis les menus. Les menus sont recalés pour rester au-dessus de `windBottom`.

## Audio et voix

`audio.js` synthétise les effets et une nappe originale (55 Hz et 82,5 Hz) via Web Audio. La nappe joue dans les menus et s’arrête en mission. Le contexte audio démarre au premier geste.

`voice.js` file les répliques. La durée visuelle est `max(0,95 s, longueur × 0,052)`. La synthèse et Piper ne partent que si le réglage le demande.

## Entrées

`input.js` normalise pointeur, clavier et manette. Le tir manette regarde `.pressed` sur les boutons 0, 5 et 7. Start est le bouton 9. Les coordonnées du pointeur sont converties dans l’espace logique de `K.view`.

## Mémoire locale

`storage.js` lit et écrit `{ v: 1, settings, records: { A, B, C, D, E } }` sous la clé `kadija-k4000-v1`. Cinq lignes maximum par mode. `qualifies` exige un score strictement positif et, si le tableau est plein, un score supérieur au plus bas.

## Intégration

`kyronext-game.json` décrit l’id `kadija-k4000`, les lanceurs et le message de fermeture. `game.requestClose` coupe la nappe, tente de fermer la fenêtre, puis poste `closed` au parent. Rien de ce dépôt n’écrit hors de son dossier, à part `localStorage` et les fichiers de port du lanceur.

## Paramètres d’URL

`?skipintro=1` ouvre le menu. `?autostart=1&mode=A` (B, C, D ou E) lance la mission. `?selftest=1` affiche le rapport interne dans `#report`.
