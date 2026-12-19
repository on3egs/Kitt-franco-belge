# Changelog — KADIJA K4000

## 1.3.2 — 2026-12-19

- Verrouillage du viseur aligné sur les cibles réellement touchables : une cible qui émerge, fuit ou reste protégée ne déclenche plus de faux signal.
- À l’acquisition, des repères encadrent la cible et sa classe de vitesse apparaît dans la couleur du réticule pour faciliter le suivi.
- Les URL des scripts modifiés sont versionnées pour forcer le rechargement du viseur.

## 1.1.0 — 2026-12-02

- Voix de Guy Chapelier intégrée dans `audio/guy/`. Les répliques sont des fichiers WAV déjà synthétisés avec le modèle du K-4000. Le jeu les lit tout seul, sans appel réseau.
- Tableau de bord repris : métal brossé, boutons éclairés, écran tactique à balayage, volant métallique, forme d’onde du module vocal, radar phosphorescent, trois cellules de tir.
- Effets plus présents : laser à halo, impact, étincelles, bourdonnement de cockpit modulé, écho court.

## 1.0.0 — 2026-12-02

Première version jouable, hors ligne, dans `C:\Games\kadija-k4000`.

- Cinq modes : Michael, KITT, poursuite double, survie, mission nocturne.
- Dix apparitions, trois tirs, quotas et tables de points calqués sur la structure Duck Hunt, avec bonus de vitesse et de précision.
- Cockpit KARR dessiné en Canvas : volant au moyeu K, module vocal ambre, radar, munitions, écran tactique, voyants.
- Michael et KITT procéduraux, six décors, herbes, oiseaux, viseur, laser arcade sans violence graphique.
- Menus, introduction, records, paramètres, pause, jalon toutes les dix manches, game over, démonstration.
- Souris, tactile, clavier, manette. Plein écran. Sauvegarde locale.
- Voix française de KARR en sous-titres. Synthèse et Piper local en option, jamais requis.
- Lanceurs Windows et Linux, manifeste `kyronext-game.json`, message `postMessage` de fermeture.
- Test Node des règles et selftest navigateur. Voir `TEST_REPORT.md` pour ce qui a réellement été exécuté.
