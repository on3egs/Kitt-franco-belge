# Battle of Tanks — annonce vocale

Date : 2026-12-01

## Cause

Le jeu annonçait à chaque démarrage « By Kyronext. By Manix. » avec la synthèse anglaise `en-US`. Le navigateur prononçait ainsi « By » comme « Bye ». La fonction choisissait aussi immédiatement une voix puis rappelait `speak()` via un délai de 180 ms, ce qui pouvait relire l'annonce quand les voix étaient déjà disponibles.

## Correction

- L'annonce de démarrage est désormais une courte phrase française, distincte du crédit.
- La synthèse privilégie une voix `fr-BE`, puis `fr-FR`, et n'envoie l'utterance qu'une fois, même si `voiceschanged` et le repli temporisé se chevauchent.
- Le crédit du créateur reste affiché une seule fois dans l'écran d'accueil. Les crédits ne sont plus prononcés à chaque partie ni à l'écran de reprise.
- Le cache du jeu est invalidé via l'URL de la carte arcade.
- Un test Node intégré au workflow de déploiement vérifie l'unicité de la lecture avec voix déjà chargée ou chargée tardivement.

## Vérifications

- `node scripts/test-battle-of-tanks-voice.cjs` : réussi.
- Edge 158 en mode headless, synthèse vocale contrôlée : l'écran s'ouvre, le bouton d'engagement passe au HUD et une seule phrase `Systèmes prêts. À toi de jouer.` est émise avec `fr-BE`.
- `git diff --check` : réussi.

Le test navigateur utilise une synthèse vocale simulée et ne valide pas le rendu sonore d'un téléphone physique. Le déploiement public dépend du push vers `main` et de la réussite du workflow GitHub Actions.
