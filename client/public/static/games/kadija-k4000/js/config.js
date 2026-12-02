(function (K) {
  'use strict';
  K.config = {
    id: 'kadija-k4000',
    title: 'KADIJA K4000',
    version: '1.1.0',
    storageKey: 'kadija-k4000-v1',
    designW: 1280,
    designH: 720,
    classColor: { slow: '#e6e6ea', med: '#3aa0ff', fast: '#ff3b3b' },
    className: { slow: 'LENT', med: 'MOYEN', fast: 'RAPIDE' },
    modes: [
      { id: 'A', label: 'MICHAEL KNIGHT', hud: 'MICHAEL', blurb: 'Une cible à la fois. Trois tirs. Il court, se cache, change de direction.' },
      { id: 'B', label: 'KARR CONTRE KITT', hud: 'KITT', blurb: 'KITT traverse le décor. Visez la Trans Am noire et son scanner rouge.' },
      { id: 'C', label: 'POURSUITE DOUBLE', hud: 'DOUBLE', blurb: 'Michael et KITT ensemble. Trois tirs pour les deux.' },
      { id: 'D', label: 'SURVIE', hud: 'SURVIE', blurb: 'Vagues sans fin. Trois vies. Chaque fuite vous rapproche de l\'arrêt.' },
      { id: 'E', label: 'MISSION NOCTURNE', hud: 'NOCTURNE', blurb: 'Vision nocturne et radar. Les cibles se lisent à la chaleur et aux échos.' }
    ],
    envs: {
      prairie: { name: 'PRAIRIE', skyTop: '#3f98e4', skyMid: '#8ecff6', skyBot: '#d5f0c2', hill: '#3c7a38', hillFar: '#6eaf5c', grass: '#2f8d34', grassDark: '#1c6b26', grassFront: '#124e1c', soil: '#6b4b2c', tree: '#1c5b28', trunk: '#5a3b22', cloud: 'rgba(255,255,255,0.88)', sun: '#ffe38a', accent: '#7d5a32' },
      forest: { name: 'FORÊT', skyTop: '#163c30', skyMid: '#2f6a48', skyBot: '#8aaf68', hill: '#163422', hillFar: '#2a5236', grass: '#1f5a2e', grassDark: '#143c20', grassFront: '#0c2814', soil: '#3a2a18', tree: '#0e3420', trunk: '#3a2918', cloud: 'rgba(210,224,210,0.28)', sun: '#d5e2a8', accent: '#1a3a22' },
      desert: { name: 'DÉSERT', skyTop: '#3b82c8', skyMid: '#e8c98a', skyBot: '#f2d7a6', hill: '#c17d45', hillFar: '#e2b07a', grass: '#c6a15c', grassDark: '#a78440', grassFront: '#8a682e', soil: '#e0bc72', tree: '#2d6a34', trunk: '#6d5432', cloud: 'rgba(255,250,240,0.55)', sun: '#fff3c8', accent: '#c45a28' },
      road: { name: 'ROUTE', skyTop: '#3b86d2', skyMid: '#9ed0ef', skyBot: '#c6e4ae', hill: '#4e8a40', hillFar: '#7aaa60', grass: '#3b8738', grassDark: '#28662a', grassFront: '#18481e', soil: '#5a5e62', tree: '#1d5a2a', trunk: '#5b3e28', cloud: 'rgba(255,255,255,0.82)', sun: '#ffe6a0', accent: '#d8a020' },
      night: { name: 'NUIT', skyTop: '#04060e', skyMid: '#0b1830', skyBot: '#12243c', hill: '#0b1914', hillFar: '#14281e', grass: '#0d2616', grassDark: '#08180e', grassFront: '#05110a', soil: '#14181c', tree: '#06140e', trunk: '#1a140e', cloud: 'rgba(170,186,210,0.07)', sun: '#e4ecff', accent: '#8ec8ff' },
      flag: { name: 'BASE F.L.A.G.', skyTop: '#121c2e', skyMid: '#3a4c64', skyBot: '#6d6848', hill: '#2a312c', hillFar: '#3e483e', grass: '#3a4632', grassDark: '#283426', grassFront: '#1a2418', soil: '#4a5056', tree: '#223226', trunk: '#3a3228', cloud: 'rgba(190,200,210,0.22)', sun: '#ffd7a0', accent: '#ff9a1f' }
    },
    defaults: {
      volume: 8,
      quality: 'auto',
      voiceMode: 'guy',
      voicePack: 'guy',
      piperUrl: '',
      shake: true,
      scanlines: true,
      reducedFlash: false,
      touchSlop: true
    }
  };
})(window.KADIJA = window.KADIJA || {});
