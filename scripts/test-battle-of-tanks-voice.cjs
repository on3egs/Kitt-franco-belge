const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const game = fs.readFileSync(path.join(root, 'client/public/static/games/battle-of-tanks/index.html'), 'utf8');
const arcade = fs.readFileSync(path.join(root, 'client/src/pages/Arcade.tsx'), 'utf8');
const startup = game.match(/speakRobot\("([^"]+)",\s*true\);/);
assert.ok(startup, 'Le jeu doit conserver son annonce de démarrage.');
assert.equal(startup[1], 'Systèmes prêts. À toi de jouer.');
assert.doesNotMatch(startup[1], /manix|kyronext/i, 'Les crédits ne doivent pas être lus à chaque partie.');
const gameOver = game.match(/ov\.querySelectorAll\("p"\)\[1\]\.textContent\s*=\s*"([^"]+)"/);
assert.ok(gameOver, 'Le jeu doit conserver son message de fin.');
assert.equal(gameOver[1], 'Bataille terminée. Tu peux redéployer le char.');
assert.doesNotMatch(gameOver[1], /manix|kyronext/i, 'La reprise ne doit pas répéter les crédits.');
assert.match(game, /<p class="credit">By Manix of KITT Franco-Belge<\/p>/, 'Le crédit visible de la page d’accueil est conservé.');
assert.match(game, /K-4000 · MODE BATAILLE/, 'Le bandeau décrit le jeu plutôt que de doubler le crédit.');
assert.equal((game.match(/\bBy Manix\b/gi) || []).length, 1, 'Une seule mention visuelle du crédit doit rester dans le jeu.');
assert.doesNotMatch(arcade, /Affronte les vagues de blindés\. By Kyronext · By Manix\./);
assert.match(arcade, /battle-of-tanks\/\?v=20261201-1/, 'Le catalogue invalide le cache de la version mise à jour.');
const fn = game.match(/  function speakRobot\(text, force\) \{[\s\S]*?\r?\n  \}\r?\n  function robotBeep/);
assert.ok(fn, 'La fonction de synthèse vocale doit être présente.');
const speakRobot = fn[0].replace(/\r?\n  function robotBeep$/, '');
function harness(initialVoices) {
  const spoken = [];
  let voices = initialVoices;
  let voicesChanged;
  const synthesis = {
    getVoices: () => voices,
    cancel() {},
    speak: utterance => spoken.push({ text: utterance.text, lang: utterance.lang, voice: utterance.voice?.lang }),
    addEventListener: (_name, listener) => { voicesChanged = listener; },
  };
  const context = {
    voiceDone: false,
    window: { speechSynthesis: synthesis },
    SpeechSynthesisUtterance: function (text) { this.text = text; },
    unlockAudio() {}, robotBeep() {}, setTimeout,
  };
  vm.runInNewContext(`${speakRobot}; speakRobot("${startup[1]}", true);`, context);
  return { spoken, setVoices(next) { voices = next; voicesChanged?.(); } };
}
(async () => {
  const ready = harness([{ name: 'French (Belgium)', lang: 'fr-BE' }]);
  await new Promise(resolve => setTimeout(resolve, 220));
  assert.equal(ready.spoken.length, 1, 'La voix déjà disponible ne doit être envoyée qu’une fois.');
  assert.equal(ready.spoken[0].text, startup[1]);
  assert.equal(ready.spoken[0].lang, 'fr-BE');
  const late = harness([]);
  setTimeout(() => late.setVoices([{ name: 'French', lang: 'fr-FR' }]), 40);
  await new Promise(resolve => setTimeout(resolve, 240));
  assert.equal(late.spoken.length, 1, 'La course voiceschanged/délai ne doit pas doubler la lecture.');
  assert.equal(late.spoken[0].lang, 'fr-FR');
  const delayed = harness([]);
  setTimeout(() => delayed.setVoices([{ name: 'French Belgium', lang: 'fr-BE' }]), 240);
  await new Promise(resolve => setTimeout(resolve, 320));
  assert.equal(delayed.spoken.length, 1, 'Le repli vocal ne doit pas être rejoué quand les voix arrivent tardivement.');
  console.log('OK Battle of Tanks : crédit visuel unique, annonce française, TTS unique voix prête, chargée tôt ou arrivée après le repli, cache contrôlé.');
})().catch(error => { console.error(error); process.exitCode = 1; });
