# Rapport de test — KADIJA K4000 1.0.0

Date des essais : 2026-12-02. Machine : Windows, Node v24, Edge headless (binaire versionné, port de débogage 9222, profil isolé dans le dossier temporaire). Serveur statique : `py -3 -m http.server 8766 --bind 127.0.0.1` depuis `C:\Games\kadija-k4000`.

## Règles, hors navigateur

Commande : `node tests/rules.test.cjs`

Sortie :

```
rules.test.cjs OK
```

`node --check` a été passé sur les douze scripts de `js/` avant la campagne navigateur. Les derniers correctifs (menu paramètres, halo de nuit, marqueur de classe) ont ensuite été rechargés par le navigateur avec le cache désactivé : le selftest ci-dessous s’exécute sur cette version.

## Selftest navigateur

URL : `http://127.0.0.1:8766/index.html?selftest=1&v=4`

Sortie exacte de `#report` :

```
OK   quota
OK   score 900
OK   environnements
OK   ellipse centre
OK   ellipse hors cible
OK   tir au centre
OK   munition décrémentée
OK   points 900
OK   tir à côté sans points
OK   munition après raté
OK   pas de touche si caché
OK   dessin des six décors et du cockpit
DRAW40_MS 300.0
OK   quota 6 valide la manche
OK   quota manqué
OK   survie: dernière vie
FAILS 0
FPS_SAMPLE 0
FAULT 
```

`FAILS 0` et `FAULT` vide : pas d’échec de règle, pas d’exception JavaScript remontée. `DRAW40_MS 300.0` mesure 40 appels à `draw()` dans Edge headless sans GPU, soit environ 7,5 ms par image. Ce n’est pas une mesure Jetson ni la boucle `requestAnimationFrame`. `FPS_SAMPLE 0` vient de là : le compteur d’images du jeu n’était pas celui qui a été chronométré.

## Cinq modes, stockage, entrée

Sur la même page déjà chargée, 240 pas de 1/60 s par mode, puis un `PointerEvent` tactile synthétique, Espace, un essai de `requestFullscreen`, une écriture de score puis un effacement.

Sortie exacte :

```
A steps 240
B steps 240
C steps 240
D steps 240
E steps 240
touch+keyboard step ok
fullscreen function
save true top 4242
fault 
```

Le score d’essai a été effacé par `resetRecords()` dans le profil headless. Le plein écran n’a pas été ouvert : headless, sans geste utilisateur. Seul `typeof requestFullscreen === "function"` est vérifié. Le tactile est un événement synthétique, pas un doigt. La manette et Piper n’ont pas été branchés.

## Lecture d’écran

Captures 1280×720 après rechargement sans cache : menu principal, sélection des cinq modes, paramètres, manche A, manche B, manche E.

Constat visuel : les boutons du menu tiennent dans le pare-brise. Le titre PARAMÈTRES ne recouvre plus VOLUME. Le score en haut à gauche ne passe pas sous le bouton PLEIN. Michael a les cheveux bruns, la veste noire et le jean bleu. KITT est une silhouette noire de Trans Am avec le sous-titre « Présence de KITT confirmée. » et le module vocal allumé. La nuit montre un halo thermique, plus un rectangle de débogage. Le cockpit reste lisible : pod, écran tactique, volant K, radar, trois tirs.

## Hors ligne

Recherche des URL dans les sources du jeu : le seul `http://` fixe est l’attribut `xmlns` de `favicon.svg`, plus les messages des lanceurs vers `127.0.0.1`. Aucun script, aucune feuille et aucune image ne sont chargés depuis un CDN. Piper ne part que si l’utilisateur choisit ce mode et saisit une URL.

## Non vérifié sur matériel réel

- Jetson Orin Nano, Orin NX, AGX Xavier.
- Téléphone physique.
- Manette physique et vibration.
- Serveur Piper en marche.
- Entrée réelle en plein écran (le bouton et l’appel existent, le headless ne peut pas les confirmer).
- Les 60 images/s sur GPU. Le chiffre de 7,5 ms ci-dessus est un plafond headless, pas une promesse de console.
