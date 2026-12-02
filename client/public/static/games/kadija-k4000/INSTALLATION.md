# Installation — KADIJA K4000

Le jeu est un dossier statique. Il n’a pas de dépendance npm, pas de compilation et pas d’accès Internet obligatoire.

## Windows

1. Garder le dossier `C:\Games\kadija-k4000` tel quel.
2. Python 3 doit être disponible sous la commande `py`.
3. Lancer `launch.bat`.
4. Le navigateur s’ouvre sur `http://127.0.0.1:<port>/`. Le port de départ est 8765. S’il est pris, le script prend le suivant et l’écrit dans `.kadija-server.port`.
5. Pour arrêter le serveur, lancer `close.ps1` dans le même dossier. Il ferme le processus qui écoute ce port.

`index.html` s’ouvre aussi en double-clic. Certains navigateurs limitent alors le stockage local ou le plein écran. Le serveur local reste le mode conseillé.

## Linux et NVIDIA Jetson

Orin Nano, Orin NX et AGX Xavier utilisent le même paquet. Le rendu est en Canvas 2D, sans WebGL obligatoire.

```sh
cd kadija-k4000
chmod +x launch.sh close.sh
./launch.sh
```

Python 3 est requis (`python3 -m http.server`). Arrêt : `./close.sh`.

En qualité AUTO, un appareil avec 6 cœurs ou moins, ou 4 Go de mémoire annoncée par le navigateur, plafonne le ratio de pixels à 1. La qualité BASSE plafonne le canvas à 1280×720. Si la cadence mesurée en jeu passe sous 40 images/s après l’échantillon de démarrage, la qualité AUTO descend une fois sur BASSE et enregistre ce choix.

Ce dépôt n’a pas été exécuté sur un Jetson. Le comportement ci-dessus est celui du code, pas une mesure sur la carte.

## Navigateur et téléphone

Navigateurs visés : Chrome, Edge, Firefox, Safari récents. Le viewport est verrouillé pour le tactile. Les boutons II et PLEIN restent à l’écran. Le jeu recalcule une surface logique 16:9 ou portrait et la letterboxe.

Aucun téléphone physique n’a été branché pour cette version. Le tactile a été simulé par un `PointerEvent` dans un Edge headless.

## Piper (facultatif)

1. Lancer un serveur Piper sur la machine, capable de répondre à `POST` avec un corps JSON `{ "text": "...", "lang": "fr" }` et un buffer audio décodable par Web Audio.
2. Dans PARAMÈTRES, passer VOIX KARR sur PIPER.
3. Saisir l’URL, par exemple `http://127.0.0.1:5000/`.
4. Laisser le champ vide ou revenir sur VISUAL pour ne plus appeler le serveur.

## Intégration KYRONEXT

Ne pas copier le jeu dans un autre titre. Le manifeste `kyronext-game.json` décrit l’entrée, les lanceurs et le message de fermeture. Une page parente peut embarquer `index.html?skipintro=1` ou `index.html?autostart=1&mode=A` dans une iframe, puis envoyer `postMessage` comme indiqué dans le README.

## Fichiers produits par le lanceur

`.kadija-server.port` et, si un lanceur l’écrit, `.kadija-server.pid`. Ils servent uniquement à `close.ps1` / `close.sh`. Les scores restent dans le navigateur, pas dans ces fichiers.
