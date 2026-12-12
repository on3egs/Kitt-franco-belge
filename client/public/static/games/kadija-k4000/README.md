# KADIJA K4000

Jeu de tir arcade hors ligne. Le joueur est installé dans le cockpit de KARR et vise, à travers le pare-brise, Michael Knight et KITT. Les règles reprennent la structure de Duck Hunt (NES, 1984) : dix apparitions, trois tirs, quota de réussite, bonus de vitesse et de précision. Les graphismes, les sons et les textes sont originaux. Aucun asset Nintendo ni le thème de Knight Rider ne sont inclus.

Version 1.3.1. Dossier autonome : `C:\Games\kadija-k4000`.

Sur le site, le jeu est aussi servi dans l’arcade : [https://kitt-franco-belge.be/static/games/kadija-k4000/](https://kitt-franco-belge.be/static/games/kadija-k4000/) et la page [https://kitt-franco-belge.be/jeux/](https://kitt-franco-belge.be/jeux/). Sur le K-4000, le bouton KADIJA ouvre la copie locale.

## Lancer

Windows : double-clic sur `launch.bat`. Le script ouvre `http://127.0.0.1:` suivi du premier port libre à partir de 8765.

Linux, y compris Jetson : `chmod +x launch.sh close.sh` puis `./launch.sh`.

Le jeu se charge aussi en ouvrant `index.html` directement (`file://`) : les scripts ne sont pas des modules ES et aucun fichier n’est téléchargé au démarrage.

Fermer le serveur local : `close.ps1` (Windows) ou `./close.sh` (Linux). Depuis un menu parent, envoyer :

```js
iframe.contentWindow.postMessage({ type: 'kadija-k4000', action: 'close' }, '*');
```

KARR répond `{ type: 'kadija-k4000', action: 'closed' }`. `action: 'pause'` met la partie en pause.

## Commandes

| Action | Souris / tactile | Clavier | Manette (standard) |
| --- | --- | --- | --- |
| Viser | déplacer le pointeur | flèches ou ZQSD / WASD | sticks |
| Tirer / valider | clic ou tap dans le pare-brise | Entrée ou Espace | A, RB ou RT |
| Pause / retour | bouton II | Échap | Start |
| Plein écran | bouton PLEIN | F | — |
| Muet | — | M | — |
| Afficher les FPS | — | F3 | — |

Un tap bref tire à la levée du doigt ; glisser permet de viser et un appui prolongé ne tire pas. En portrait, le cockpit se répartit entre les munitions, la voix et le radar.

Un tap sous le pare-brise (cockpit, boutons) ne consomme pas de munition. L’aide tactile, activée dans les paramètres, élargit l’ellipse de touche de `8 × unité` uniquement pour un pointeur `touch`. Sur un écran logique de 720 px de haut, l’unité vaut 1,7.

## Modes

- **A — Michael Knight.** Une cible, trois tirs, dix apparitions.
- **B — KARR contre KITT.** La Trans Am noire et son scanner rouge.
- **C — Poursuite double.** Michael et KITT en même temps, trois tirs partagés. La vague compte comme une réussite si au moins une des deux cibles est touchée. Le bonus parfait n’est donné que si chaque cible de la manche est touchée.
- **D — Survie.** Pas de quota. Trois vies. Chaque fuite retire une vie. La manche interne avance toutes les quatre vagues et la vitesse augmente.
- **E — Mission nocturne.** Toujours le décor de nuit, halo thermique et radar.

À partir de la manche 2, KITT peut traverser la scène pour couvrir Michael (modes A, C, D, E). Tirer sur ce KITT protecteur consomme un tir et ne marque pas.

## Score

Quota : manches 1–10 : 6/10 ; 11–12 : 7 ; 13–14 : 8 ; 15–19 : 9 ; 20 et plus : 10.

Points de base, lent / moyen / rapide : manches 1–5 : 500 / 1000 / 1500 ; 6–10 : 800 / 1600 / 2400 ; 11 et plus : 1000 / 2000 / 3000. Le losange au-dessus de Michael reprend ces trois couleurs.

Bonus de vitesse : jusqu’à 50 % de la base si le tir est immédiat. Bonus de précision : 15 % de la base pour chaque balle encore en charge après le tir. Bonus parfait : 10000 (manches 1–10), 15000 (11–15), 20000 (16–20), 30000 (21+). Le mode D n’a pas ce bonus de manche.

Les cinq meilleurs scores de chaque mode sont gardés dans `localStorage`, clé `kadija-k4000-v1`.

## Décors

Prairie, forêt, désert, route, nuit, base F.L.A.G. Ils se débloquent par paires de manches, dans cet ordre. Le mode E reste de nuit.

## Voix

Par défaut, la voix est celle de Guy Chapelier, déjà enregistrée dans `audio/guy/`. Ces WAV viennent du modèle Piper du K-4000. Le jeu les joue tout seul : le modèle de 61 Mo n’est pas recopié, et aucun serveur vocal n’est requis. Les sous-titres et le module vocal restent affichés. Dans les paramètres : GUY CHAPELIER, VISUEL, SYNTHÈSE ou PIPER. Piper reste un POST JSON optionnel `{ "text", "lang": "fr" }`.

## Démonstration

Le menu passe en attract après environ 28 s d’inactivité, l’écran titre après environ 24 s. Une entrée réelle quitte la démo. La démo n’écrit pas de record.

## Fin de partie

Franck (KR95) vient récupérer Michael dans son K‑4000 rouge après une défaite. Le bouton **Passer**, Échap ou Entrée ramène à **Rejouer**. Le réglage de mouvements réduits présente deux tableaux fixes. La réplique de KARR est sous-titrée et lue par une voix française de synthèse hors ligne, distincte de Guy Chapelier. Le mode visuel et le mode muet gardent uniquement le sous-titre.
