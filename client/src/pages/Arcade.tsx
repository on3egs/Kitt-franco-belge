import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { ArrowLeft, ExternalLink, Gamepad2, LoaderCircle, Play, RotateCcw, Search, ShieldCheck, Star, Volume2, VolumeX, X } from "lucide-react";
import { speakSiteAnnouncement, stopSiteSpeech } from "../utils/siteSpeech";
import "./arcade.css";
import "./arcade-enhancements.css";

type Game = {
  id: string;
  name: string;
  mode: string;
  description: string;
  src: string;
  controls: string;
  badge: string;
  icon: string;
  group: "agx" | "site";
  keywords?: string;
};

// Les dix jeux de l’arcade KYRONEXT installée sur l’AGX Orin.
const AGX_GAMES: Game[] = [
  { id: "battle-of-tanks", name: "Battle of Tanks", mode: "Combat · 3D", description: "Missions, blindés d’assaut et missiles à tête chercheuse. Gagne des bonus de secteur et tiens les vagues ennemies.", src: "/static/games/battle-of-tanks/?v=20261220-missions", controls: "Z/W avancer · S reculer · Q/A–D châssis · souris tourelle · clic gauche/espace tirer · clic droit/X missile · P pause", badge: "NOUVEAU · 3D · BY MANIX", icon: "▣", group: "agx", keywords: "tank tanks bataille char 3d amiga combat canon kyronext manix missile mission" },
  { id: "kadija-k4000", name: "KADIJA K4000", mode: "Tir · cockpit KARR", description: "Depuis le pare-brise de KARR, vise Michael Knight et KITT. Dix apparitions, trois tirs, cinq modes et records locaux. By Manix.", src: "/static/games/kadija-k4000/", controls: "Souris ou tactile dans le pare-brise · flèches ou ZQSD · Espace : tir · Échap : pause · F : plein écran · manette A / RB / RT", badge: "NOUVEAU · KARR · K4000", icon: "◈", group: "agx", keywords: "kadija k4000 karr kitt michael knight duck hunt tir laser cockpit viseur nuit survie" },
  { id: "kitt-block-mode", name: "KITT · Monde en blocs", mode: "Patrouilles FLAG · Construction · 3D", description: "Dépanne avec KITT, enquête sur KARR, construis tes avant-postes et équipe ta voiture chez Bonnie. Bar-arcade, sept radios et construction partagée dans des salles de 16 pilotes.", src: "https://kitt.kitt-franco-belge.be/static/games/kitt-blocks/", controls: "ZQSD / WASD · P : patrouilles · J : scanner · E : utiliser · F : appeler KITT · Espace : saut / Turbo · touches configurables", badge: "PATROUILLES · GARAGE · BAR-ARCADE", icon: "🧱", group: "agx", keywords: "minecraft minercraft voxel bac sable blocs moutons monstres creatures créatures halloween lilou alexia bistro bar pacman tetris patrouille scanner radio garage bonnie karr" },
  { id: "stunt", name: "Knight Racer · Stunt Racing", mode: "Course · 3D / 2D", description: "Grand Tour : dix circuits fermés, reliefs légers, braquage corrigé, KITT/KARR, studio de création et version Windows.", src: "/kitt-stunt-racing/?kyronex=1&v=20261220-steering", controls: "Flèches ou WASD : conduite · Espace : turbo · Échap : pause", badge: "JEU AGX · BY MANIX", icon: "🏁", group: "agx" },
  { id: "pacman", name: "Pac-Man", mode: "Labyrinthe · arcade", description: "Traverse le labyrinthe, évite les fantômes et ramasse les bonus. Une version arcade originale du projet.", src: "/static/games/index.html?game=pacman", controls: "Flèches · WASD · commandes à l’écran", badge: "JEU AGX · SOLO", icon: "◉", group: "agx" },
  { id: "tetris", name: "Tetris", mode: "Puzzle · arcade", description: "Empile les pièces, enchaîne les lignes et vise le meilleur score avec réserve et aperçu de la prochaine pièce.", src: "/static/games/index.html?game=tetris", controls: "← → déplacer · ↑ tourner · Espace : chute · P : pause", badge: "JEU AGX · SOLO", icon: "▦", group: "agx" },
  { id: "space-knight-rider", name: "Space Knight Rider", mode: "Combat · arcade", description: "Décolle, choisis ton pilote et affronte les vagues ennemies avec un arsenal évolutif.", src: "/static/games/space_invaders_pro/", controls: "Flèches · Espace : tir · commandes à l’écran", badge: "JEU AGX · COMBAT", icon: "▲", group: "agx" },
  { id: "asteroids-pro", name: "Astéroïdes Pro", mode: "Survie · arcade", description: "Pilote avec inertie, économise tes boucliers et traverse des vagues de débris toujours plus denses.", src: "/static/games/asteroids_pro/", controls: "Flèches · Espace : tir · commandes indiquées en jeu", badge: "JEU AGX · SURVIE", icon: "☄", group: "agx" },
  { id: "asteroids-3d", name: "Astéroïdes 3D Ultra", mode: "Survie · 3D", description: "Défends le secteur FLAG, fragmente les rochers, récupère bouclier et tir rapide et progresse à travers des niveaux sans fin.", src: "/static/games/3d/asteroids-3d-ultra.html?v=20261030-spacecloud-ui2", controls: "Z/W accélérer · Q/D tourner · Espace tirer · P pause · commandes tactiles", badge: "JEU AGX · 3D ULTRA · BY MANIX", icon: "☄", group: "agx" },
  { id: "tron", name: "TRON · duel contre KARR", mode: "Duel · stratégie", description: "Trace ta route et enferme l’adversaire dans l’arène lumineuse. Le duel se joue dans le navigateur.", src: "/static/games/index.html?game=tron", controls: "Flèches ou WASD · commandes tactiles disponibles", badge: "JEU AGX · DUEL", icon: "◈", group: "agx" },
  { id: "space-invaders", name: "Space Invaders", mode: "Tir · arcade", description: "Repousse les vagues, améliore ton arsenal et prépare-toi aux boss.", src: "/static/games/index.html?game=spaceinvaders", controls: "Flèches · Espace : tir · P : pause", badge: "JEU AGX · ARCADE", icon: "👾", group: "agx" },
  { id: "pacman-3d", name: "Pac-Man 3D", mode: "Labyrinthe · 3D", description: "Explore le labyrinthe en trois dimensions et change de caméra selon ta façon de jouer.", src: "/static/games/3d/pacman-3d.html", controls: "Touches et commandes tactiles indiquées au lancement", badge: "JEU AGX · IMMERSION", icon: "◉", group: "agx" },
  { id: "tetris-3d", name: "Tetris 3D Ultra", mode: "Puzzle · 3D", description: "Blockout 5×5×14 : complète des couches horizontales, rotation sur 3 axes, caméra orbitale et radar 5×5.", src: "/static/games/3d/tetris-3d-ultra.html?v=20261123-ultra2", controls: "←→ écran · Z/S profondeur · ↑/E X C rotation · Espace chute · MAJ réserve · glisser caméra", badge: "JEU AGX · 3D ULTRA", icon: "▦", group: "agx" },
  { id: "invaders-3d", name: "Invaders 3D", mode: "Combat · 3D", description: "Protège la base FLAG pendant dix vagues : abris destructibles, combos, modules bonus et vaisseau doré à intercepter.", src: "/static/games/3d/space-invaders-3d-ultra.html?v=20261030-missions-bonus1", controls: "← → ou Q/D déplacer · Espace tirer · X bombe · P pause · tactile", badge: "JEU AGX · COMBAT 3D · BY MANIX", icon: "✦", group: "agx" },
  { id: "shadow-karr", name: "Shadow of KARR", mode: "Aventure · 8 missions", description: "Une campagne à défilement avec KITT, des adversaires et des combats de boss.", src: "/static/games/shadow-of-karr/", controls: "Commandes indiquées dans le jeu", badge: "JEU AGX · CAMPAGNE", icon: "▰", group: "agx" },
];

const SITE_GAMES: Game[] = [
  { id: "kitt-neon-arcade", name: "KITT Neon Arcade · 10 jeux", mode: "Mini-jeux · arcade rétro", description: "Snake, Pong, casse-briques, Démineur, 2048, Memory, Puissance 4, Bubble Shooter, Simon et Chasse aux cibles. Dix jeux originaux adaptés au clavier et au tactile.", src: "/static/games/kitt-arcade/", controls: "Clavier ou écran tactile · commandes indiquées dans chaque jeu", badge: "10 NOUVEAUX JEUX", icon: "🕹️", group: "site" },
  { id: "manix-classics", name: "Manix Arcade Classics", mode: "10 jeux · 100 niveaux", description: "Dix classiques d’arcade recodés à notre manière : Snake, casse-briques, Pong, démineur, Asteroids et plus. Records réunis dans le Hall of Fame.", src: "/static/games/manix-classics/", controls: "Clavier · souris · tactile · commandes à l’écran", badge: "NOUVEAU · BY MANIX", icon: "🏆", group: "site" },
  { id: "manix-expansion", name: "Manix Arcade Missions · 10 jeux", mode: "10 bornes · 10 missions", description: "Dix nouveautés jouables : Turbo Run, Lander, Pinball, Bomber, Match-3, Nevada Rally, tir sur cible, défense de tour, plateforme et Codebreaker FLAG. Briefing, bonus, commandes tactiles et records locaux.", src: "/static/games/manix-expansion/index.html?v=20261030-1", controls: "ZQSD / flèches · espace · souris ou tactile selon la borne", badge: "10 NOUVEAUX JEUX · BY MANIX", icon: "🎮", group: "site" },
  { id: "arcade-hall-of-fame", name: "Hall of Fame universel", mode: "Classement · tous les jeux", description: "Retrouve les records locaux des jeux KYRONEXT et des dix nouveaux classiques dans un seul tableau filtrable.", src: "/static/games/high-scores.html", controls: "Filtres par jeu · records de ce navigateur", badge: "CLASSEMENT", icon: "★", group: "site" },
  { id: "adventure", name: "KITT Adventure", mode: "Course · arcade", description: "Évite le trafic, ramasse les bonus et fais grimper ton score dans cette aventure rétro.", src: "/kitt-adventure/", controls: "Flèches ou WASD · Espace : turbo · T : bouclier", badge: "CRÉATION DU SITE", icon: "🚘", group: "site" },
  { id: "maze", name: "KITT Maze Run", mode: "Labyrinthe · arcade", description: "Récupère les cellules d’énergie et échappe aux drones dans un labyrinthe original.", src: "/kitt-maze/", controls: "Flèches · WASD · ZQSD · commandes à l’écran", badge: "CRÉATION ORIGINALE", icon: "⌘", group: "site" },
  { id: "blocks", name: "KITT Tetris · Night Shift", mode: "Puzzle · arcade K.I.T.T.", description: "Jeu original By Manix : réserve de pièce, fantôme de pose, combos, missions de 10 lignes, effets sonores mémorisés, record local et commandes tactiles.", src: "/kitt-blocks/", controls: "← → / A-D déplacer · ↑/W/X tourner · ↓ descendre · Espace chute · C réserve · P pause", badge: "BY MANIX · KITT NIGHT SHIFT", icon: "▥", group: "site", keywords: "tetris blocks block drop puzzle pieces lignes reserve hold combo mission kitt night shift manix" },
  { id: "midnight-runner", name: "Midnight Runner", mode: "Course · arcade 16-bit", description: "Faufile-toi dans la ville de nuit, évite le trafic, récupère l’énergie et tiens jusqu’à l’arrivée.", src: "/static/games/midnight-runner/", controls: "← → ou A/D · Espace : turbo · P/Échap : pause · M : sons · tactile", badge: "NOUVEAU · BY MANIX", icon: "🏎️", group: "site" },
  { id: "signal-zero", name: "KITT — Signal Zéro", mode: "Survie · arcade 16-bit", description: "Explore une région plongée dans le noir, rassemble carburant et pièces, sauve des survivants et rallume la balise avec l’aide de KITT.", src: "/static/games/signal-zero/", controls: "Flèches/ZQSD/WASD · E : agir · F : scanner · Maj : sprint · P : pause · tactile", badge: "NOUVEAU · BY MANIX", icon: "⚡", group: "site" },
  { id: "circuit-sentinel", name: "Circuit Sentinel", mode: "Stratégie · tower defense", description: "Construis trois types de tourelles, protège les virages et tiens dix vagues d’intrus sur un circuit en vue tactique.", src: "/static/games/circuit-sentinel/?v=20261030-1", controls: "Souris ou tactile · choisir une sentinelle puis cliquer hors de la route", badge: "NOUVEAU · BY MANIX", icon: "🛡️", group: "site" },
  { id: "signal-rhythm", name: "Signal Rhythm", mode: "Rythme · précision", description: "Six secteurs et environ 55 secondes : suis la couleur des notes et frappe au passage sur la ligne lumineuse. Le tempo souple aide à prendre le rythme.", src: "/static/games/signal-rhythm/", controls: "A/S/D/F ou flèches · commandes tactiles · Échap : pause", badge: "NOUVEAU · BY MANIX", icon: "🎵", group: "site" },
  { id: "neon-solitaire", name: "Neon Solitaire", mode: "Cartes · Klondike", description: "Une patience Klondike complète : pioche, fondations, annulation, indices et score local avec commandes souris et tactile.", src: "/static/games/neon-solitaire/", controls: "Sélectionner une carte puis une destination · Annuler et Indice disponibles", badge: "NOUVEAU · BY MANIX", icon: "🂡", group: "site" },
];

const GAMES = [...AGX_GAMES, ...SITE_GAMES];
const COMBINING_MARKS = new RegExp("\\p{M}", "gu");
const COLLECTION_LINKS: Record<string, { href: string; name: string }[]> = {
  "kitt-neon-arcade": [
    {
      "href": "/static/games/kitt-arcade/games/circuit-snake/",
      "name": "Circuit Snake"
    },
    {
      "href": "/static/games/kitt-arcade/games/kitt-pong/",
      "name": "KITT Pong"
    },
    {
      "href": "/static/games/kitt-arcade/games/turbo-breakout/",
      "name": "Turbo Breakout"
    },
    {
      "href": "/static/games/kitt-arcade/games/flag-minesweeper/",
      "name": "Démineur FLAG"
    },
    {
      "href": "/static/games/kitt-arcade/games/kitt-2048/",
      "name": "KITT 2048 · Neon"
    },
    {
      "href": "/static/games/kitt-arcade/games/memory/",
      "name": "FLAG Memory"
    },
    {
      "href": "/static/games/kitt-arcade/games/connect-four/",
      "name": "Puissance 4"
    },
    {
      "href": "/static/games/kitt-arcade/games/bubble-shooter/",
      "name": "Bubble Shooter"
    },
    {
      "href": "/static/games/kitt-arcade/games/simon/",
      "name": "Scanner Simon"
    },
    {
      "href": "/static/games/kitt-arcade/games/whack-a-mole/",
      "name": "Chasse aux cibles"
    }
  ],
  "manix-classics": [
    {
      "href": "/static/games/manix-classics/?game=snake",
      "name": "Neon Serpent"
    },
    {
      "href": "/static/games/manix-classics/?game=breaker",
      "name": "Breaker X"
    },
    {
      "href": "/static/games/manix-classics/?game=pong",
      "name": "Pong Arena"
    },
    {
      "href": "/static/games/manix-classics/?game=crossroad",
      "name": "Crossroad 86"
    },
    {
      "href": "/static/games/manix-classics/?game=asteroid",
      "name": "Asteroid Shift"
    },
    {
      "href": "/static/games/manix-classics/?game=simon",
      "name": "Memory Core"
    },
    {
      "href": "/static/games/manix-classics/?game=minefield",
      "name": "Minefield"
    },
    {
      "href": "/static/games/manix-classics/?game=merge",
      "name": "KITT 2048 · Classics"
    },
    {
      "href": "/static/games/manix-classics/?game=invaders",
      "name": "Invaders Zero"
    },
    {
      "href": "/static/games/manix-classics/?game=missile",
      "name": "Missile Command"
    }
  ],
  "manix-expansion": [
    {
      "href": "/static/games/manix-expansion/?game=turbo-run",
      "name": "Turbo Run"
    },
    {
      "href": "/static/games/manix-expansion/?game=flag-lander",
      "name": "FLAG Lander"
    },
    {
      "href": "/static/games/manix-expansion/?game=reactor-pinball",
      "name": "Réacteur Pinball"
    },
    {
      "href": "/static/games/manix-expansion/?game=flag-bomber",
      "name": "Dépanneur Bomber"
    },
    {
      "href": "/static/games/manix-expansion/?game=bonnie-match",
      "name": "Modules de Bonnie"
    },
    {
      "href": "/static/games/manix-expansion/?game=flag-platform",
      "name": "FLAG Platformer"
    },
    {
      "href": "/static/games/manix-expansion/?game=nevada-rally",
      "name": "Nevada Rally"
    },
    {
      "href": "/static/games/manix-expansion/?game=karr-targets",
      "name": "Cibles de KARR"
    },
    {
      "href": "/static/games/manix-expansion/?game=flag-defense",
      "name": "Défense FLAG"
    },
    {
      "href": "/static/games/manix-expansion/?game=codebreaker",
      "name": "Codebreaker FLAG"
    }
  ]
};
type GameFilter = "all" | Game["group"];

function ArcadeArtwork({ game }: { game: Game }) {
  return <div className={`arcade-game-art game-art-${game.id}`} aria-hidden="true">
    <div className="arcade-game-art-grid" />
    <span>{game.icon}</span>
    <i />
  </div>;
}

const ARCADE_STAGE_HISTORY = "kittArcadeStage";

export default function Arcade() {
  const [selected, setSelected] = useState(GAMES[0]);
  const [sound, setSound] = useState(false);
  const [filter, setFilter] = useState<GameFilter>("all");
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get("q") || "");
  const [genre, setGenre] = useState("Tout");
  const [sort, setSort] = useState("collection");
  const [launched, setLaunched] = useState(false);
  const [reload, setReload] = useState(0);
  const [slowLoad, setSlowLoad] = useState(false);
  const arcadeRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const promoVideoRef = useRef<HTMLVideoElement>(null);
  const launcher = useRef<{ element: HTMLElement; x: number; y: number } | null>(null);
  const nativeShell = useRef<Element | null>(null);
  const closing = useRef(false);
  const stageHistory = useRef<string | null>(null);
  const frameShellRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const clean = (value: string) => value.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase()
    // K-4000, Pac‑Man and the corresponding unhyphenated spellings find the same cards.
    .replace(/([a-z0-9])[-‐‑–—'’](?=[a-z0-9])/g, "$1");
  const visibleGames = useMemo(() => GAMES.filter(game =>
    (filter === "all" || game.group === filter) &&
    (!favoritesOnly || favorites.includes(game.id)) &&
    (genre === "Tout" || clean(game.mode).includes(clean(genre))) &&
    (!query.trim() || clean(query.trim()).split(/\s+/).every(word => clean(`${game.name} ${game.description} ${game.mode} ${game.keywords || ""} ${COLLECTION_LINKS[game.id]?.map(item => item.name).join(" ") || ""}`).includes(word)))
  ).sort((a, b) => sort === "popular" ? (plays[b.id] || 0) - (plays[a.id] || 0) : sort === "name" ? a.name.localeCompare(b.name, "fr") : 0), [filter, favoritesOnly, favorites, query, genre, sort, plays]);

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem("kitt-arcade-plays") || "{}"); if (saved && typeof saved === "object" && !Array.isArray(saved)) setPlays(Object.fromEntries(Object.entries(saved).filter(([id, count]) => GAMES.some(game => game.id === id) && typeof count === "number" && Number.isFinite(count) && count >= 0).map(([id, count]) => [id, Number(count)]))); } catch { setPlays({}); }
    try { const saved = JSON.parse(localStorage.getItem("kitt-arcade-favorites-v1") || "[]"); if (Array.isArray(saved)) setFavorites(saved.filter(id => typeof id === "string" && GAMES.some(game => game.id === id))); } catch { /* favoris facultatifs */ }
  }, []);
  useEffect(() => {
    if (!launched || frameLoaded) return;
    const timer = window.setTimeout(() => setSlowLoad(true), 18000);
    return () => window.clearTimeout(timer);
  }, [launched, frameLoaded, selected.id, reload]);
  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem("kitt-arcade-favorites-v1", JSON.stringify(next)); } catch { /* favoris facultatifs */ }
  };

  const closeGame = useCallback((fromHistory = false) => {
    if (closing.current || !frameShellRef.current) return;
    closing.current = true;
    const token = stageHistory.current;
    stageHistory.current = null;
    if (!fromHistory && token && history.state?.[ARCADE_STAGE_HISTORY] === token) history.back();
    const shell = frameShellRef.current;
    const fullscreen = document.fullscreenElement;
    // Leave only fullscreen owned by this stage (including a game's own frame).
    if (fullscreen && (fullscreen === shell || shell.contains(fullscreen))) {
      void document.exitFullscreen?.().catch(() => { /* browser already exited */ });
    }
    nativeShell.current = null;
    setLaunched(false);
    setFrameLoaded(false);
    const trigger = launcher.current;
    launcher.current = null;
    if (trigger) requestAnimationFrame(() => {
      if (frameShellRef.current) return;
      window.scrollTo({ left: trigger.x, top: trigger.y, behavior: "instant" });
      if (trigger.element.isConnected) trigger.element.focus({ preventScroll: true });
    });
  }, []);

  const choose = (game: Game, trigger: HTMLElement) => {
    promoVideoRef.current?.pause();
    launcher.current = { element: trigger, x: window.scrollX, y: window.scrollY };
    closing.current = false;
    nativeShell.current = null;
    // A same-URL entry lets the phone’s browser Back close this player before leaving the catalogue.
    const token = Math.random().toString(36).slice(2);
    try {
      history.pushState({ ...history.state, [ARCADE_STAGE_HISTORY]: token }, "", location.href);
      stageHistory.current = token;
    } catch { stageHistory.current = null; /* the visible Fermer button remains usable */ }
    // Commit the portal before solving native fullscreen inside this same click.
    flushSync(() => {
      setSelected(game);
      setLaunched(true);
      setFrameLoaded(false);
      setSlowLoad(false);
      setReload(value => value + 1);
    });
    const shell = frameShellRef.current;
    if (shell?.requestFullscreen && document.fullscreenEnabled !== false) {
      try {
        void shell.requestFullscreen().catch(() => { /* CSS player remains available */ });
      } catch { /* Older browsers can reject synchronously. */ }
    }
    closeRef.current?.focus({ preventScroll: true });
    const next = { ...plays, [game.id]: (plays[game.id] || 0) + 1 };
    setPlays(next);
    try { localStorage.setItem("kitt-arcade-plays", JSON.stringify(next)); } catch { /* stockage facultatif */ }
    if (sound) speakSiteAnnouncement(`${game.name}. Jeu sélectionné. Chargement du jeu.`, { replacePending: true, rate: 0.82, pitch: 0.78 });
  };

  useLayoutEffect(() => {
    if (!launched) return;
    // The portal is outside the site root: screen readers and Tab cannot reach the catalog behind it.
    const app = arcadeRef.current?.closest<HTMLElement>("#root") || arcadeRef.current;
    const previousInert = app?.inert;
    if (app) app.inert = true;
    document.documentElement.classList.add("arcade-player-open");
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        closeGame();
      }
    };
    const syncFullscreen = () => {
      const current = document.fullscreenElement;
      const shell = frameShellRef.current;
      if (shell && current === shell) nativeShell.current = shell;
      else if (!current && nativeShell.current === shell && shell) closeGame();
    };
    const back = (event: PopStateEvent) => {
      if (stageHistory.current && event.state?.[ARCADE_STAGE_HISTORY] !== stageHistory.current) closeGame(true);
    };
    window.addEventListener("popstate", back);
    document.addEventListener("keydown", escape);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.documentElement.classList.remove("arcade-player-open");
      if (app) app.inert = Boolean(previousInert);
    };
  }, [launched, closeGame]);

  useEffect(() => {
    if (!launched || selected.id !== "kitt-block-mode") return;
    const closeBlockMode = (event: MessageEvent) => {
      if (event.origin === "https://kitt.kitt-franco-belge.be" &&
          event.source === frameRef.current?.contentWindow &&
          event.data?.type === "kitt:blockmode:stop") closeGame();
    };
    window.addEventListener("message", closeBlockMode);
    return () => window.removeEventListener("message", closeBlockMode);
  }, [launched, selected.id, closeGame]);

  return <main className="arcade-page" ref={arcadeRef}>
    <section className="arcade-hero">
      <div className="arcade-scan" aria-hidden="true" />
      <a className="arcade-back" href="/"><ArrowLeft size={16} /> Retour au site</a>
      <div className="arcade-hero-copy">
        <span className="arcade-kicker"><span className="arcade-live" /> KITT FRANCO-BELGE · SALLE D’ARCADE</span>
        <h1>À toi de <em>jouer.</em></h1>
        <p>Courses, puzzles, labyrinthes et défis rétro : retrouve la collection AGX et les créations By Manix. Choisis ton jeu, lis les commandes et entre dans la mission.</p>
        <div className="arcade-pills">
          <span><Gamepad2 size={15} />{GAMES.length} jeux et espaces</span>
          <span><ShieldCheck size={15} />Gratuit · sans compte</span>
          <a href="#collection"><Play size={14} aria-hidden="true" />Voir les jeux ↓</a><a href="/atelier-82/">Atelier 82 · KITT en 3D</a><a href="#bande-annonce">Bande-annonce · 1 min</a><a href="/guide-logiciels/">Voir les logiciels ↗</a><a href="https://www.paypal.com/donate/?hosted_button_id=EHFTL4Y6975TU" target="_blank" rel="noopener noreferrer" className="kitt-project-donate" aria-label="Faire un don sur PayPal (nouvel onglet)">♡ Faire un don</a>
        </div>
      </div>
      <div className="arcade-hero-light" aria-hidden="true"><div className="arcade-light-inner" /></div>
    </section>

    <section id="bande-annonce" className="arcade-promo" aria-labelledby="arcade-promo-title">
      <div className="arcade-promo-copy">
        <p className="arcade-promo-label">BY MANIX · BANDE-ANNONCE</p>
        <h2 id="arcade-promo-title">Signal 1982</h2>
        <p id="arcade-promo-description">Une minute dans l’arcade KITT Franco-Belge : Stunt Racing, Pac-Man, Space Invaders, Kadija K-4000, le café et la borne de Monde en blocs, puis les quatre étapes de Battle of Tanks et un aperçu de l’atelier Kyronext. Musique originale inspirée des trackers Amiga, sans narration.</p>
        <details className="arcade-promo-archives"><summary>Versions précédentes</summary><div><a href="/media/kitt-franco-belge-signal-1982.mp4" download>Télécharger la V1</a><a href="/media/kitt-franco-belge-signal-1982-v2.mp4" download>Télécharger la V2</a></div></details>
      </div>
      <video ref={promoVideoRef} className="arcade-promo-player" width={1080} height={1350} controls playsInline preload="none" poster="/media/kitt-franco-belge-signal-1982-v3.webp" aria-label="Bande-annonce Signal 1982" aria-describedby="arcade-promo-description">
        <source src="/media/kitt-franco-belge-signal-1982-v3.mp4" type="video/mp4" />
        <p>Ton navigateur ne lit pas la vidéo. <a href="/media/kitt-franco-belge-signal-1982-v3.mp4">Ouvrir le fichier MP4</a>.</p>
      </video>
    </section>

    <aside className="kitt-offline-pack" aria-labelledby="kitt-offline-title">
      <div><small>BY MANIX · SANS INSTALLATION</small><h2 id="kitt-offline-title">37 jeux à emporter</h2><p>Choisis un pack, décompresse le ZIP puis ouvre <strong>Commencer.html</strong> ou <strong>JOUER.html</strong>, selon le pack. Tous les jeux fonctionnent sans connexion.</p></div>
      <div className="kitt-pack-options"><div><a className="kitt-pack-download" href="/downloads/Manix_Arcade_Hors_Ligne_1.0.zip" download>Classics et Midnight Runner · 11 jeux ↓</a><a href="/downloads/Manix_Arcade_Hors_Ligne_1.0.sha256">Vérifier Classics (SHA-256)</a></div><div><a className="kitt-pack-download" href="/downloads/Manix_Arcade_Neon_et_Missions_1.0.zip" download>Neon et Missions · 20 jeux ↓</a><a href="/downloads/Manix_Arcade_Neon_et_Missions_1.0.sha256">Vérifier Neon et Missions (SHA-256)</a></div><div><a className="kitt-pack-download" href="/downloads/Manix_Arcade_Circuits_et_Survie_1.0.zip" download>Circuits et Survie · 6 jeux ↓</a><a href="/downloads/Manix_Arcade_Circuits_et_Survie_1.0.sha256">Vérifier Circuits et Survie (SHA-256)</a></div></div>
    </aside>

    {launched && createPortal(
      <div ref={frameShellRef} className="arcade-player" role="dialog" aria-modal="true" aria-labelledby="arcade-player-title">
        <header className="arcade-player-bar">
          <button type="button" ref={closeRef} className="arcade-player-close" onClick={() => closeGame()} aria-label="Fermer le jeu et revenir à la collection">
            <X size={18} aria-hidden="true" /><span>Fermer</span>
          </button>
          <h2 id="arcade-player-title">{selected.name}</h2>
          <button type="button" onClick={() => { if (sound) stopSiteSpeech(); setSound(value => !value); }} aria-label="Annonces vocales" aria-pressed={sound}>
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <a href={selected.src} target="_blank" rel="noopener noreferrer" title="Ouvrir le jeu dans un nouvel onglet" aria-label="Ouvrir le jeu dans un nouvel onglet">
            <ExternalLink size={17} />
          </a>
        </header>
        <div className="arcade-player-content">
          <iframe ref={frameRef} key={`${selected.id}-${reload}`} className="arcade-frame"
            src={selected.src} title={selected.name} allow="fullscreen; gamepad; autoplay" allowFullScreen
            onLoad={() => { setFrameLoaded(true); setSlowLoad(false); }} />
          {!frameLoaded && <div className="arcade-loading" role="status">
            <LoaderCircle size={28} aria-hidden="true" />
            <strong>{slowLoad ? "Le chargement prend plus de temps" : "Préparation de la mission."}</strong>
            <span>{slowLoad ? "Essaie le nouvel onglet ou relance le chargement." : "Le jeu se prépare dans ton navigateur."}</span>
            {slowLoad && <button type="button" onClick={() => { setReload(value => value + 1); setSlowLoad(false); }}><RotateCcw size={14} /> Réessayer</button>}
          </div>}
        </div>
      </div>, document.body
    )}

    <section id="collection" className="arcade-library" aria-label="Collection de jeux">
      <div className="arcade-library-title">
        <div><span className="arcade-kicker">{AGX_GAMES.length} JEUX AGX · {SITE_GAMES.length} CRÉATIONS ET ESPACES DU SITE</span><h2>La collection KITT</h2></div>
        <span className="arcade-plays">{Object.values(plays).reduce((a, b) => a + b, 0)} lancements sur cet appareil</span>
      </div>
      <div className="arcade-filters" role="group" aria-label="Filtrer les jeux">
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Tous les jeux <span>{GAMES.length}</span></button>
        <button type="button" aria-pressed={filter === "agx"} onClick={() => setFilter("agx")}>Collection AGX <span>{AGX_GAMES.length}</span></button>
        <button type="button" aria-pressed={filter === "site"} onClick={() => setFilter("site")}>Créations du site <span>{SITE_GAMES.length}</span></button>
        <button type="button" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(value => !value)}><Star size={13} fill={favoritesOnly ? "currentColor" : "none"} /> Mes favoris <span>{favorites.length}</span></button>
      </div>
      <div className="arcade-search-bar"><label className="arcade-search"><Search size={17} /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Chercher un jeu, un style, une mission…" aria-label="Rechercher dans la collection" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Effacer la recherche"><X size={15} /></button>}</label><label>Style<select value={genre} onChange={e => setGenre(e.target.value)}>{["Tout", "3D", "Course", "Puzzle", "Labyrinthe", "Combat", "Survie", "Construction", "Multijoueur"].map(value => <option key={value}>{value}</option>)}</select></label><label>Trier<select value={sort} onChange={e => setSort(e.target.value)}><option value="collection">Ordre de la collection</option><option value="popular">Mes plus joués</option><option value="name">Nom de A à Z</option></select></label></div>
      <p className="arcade-search-count" role="status">{visibleGames.length} résultat{visibleGames.length > 1 ? "s" : ""} <span>Les jeux se chargent uniquement quand tu cliques sur Jouer.</span></p>
      <div className="arcade-cards">
        {visibleGames.map((game) => <article className={`arcade-card ${selected.id === game.id ? "selected" : ""}`} key={game.id}>
          <div className={`arcade-card-art art-${game.id}`}>
            <span className="arcade-card-number">{String(GAMES.indexOf(game) + 1).padStart(2, "0")}</span>
            <button type="button" className={`arcade-favorite ${favorites.includes(game.id) ? "is-favorite" : ""}`} onClick={() => toggleFavorite(game.id)} aria-label={`${favorites.includes(game.id) ? "Retirer" : "Ajouter"} ${game.name} ${favorites.includes(game.id) ? "des" : "aux"} favoris`} aria-pressed={favorites.includes(game.id)}><Star size={17} fill={favorites.includes(game.id) ? "currentColor" : "none"} /></button>
            <ArcadeArtwork game={game} />
            <span className="arcade-art-label">{game.mode.toUpperCase()}</span>
          </div>
          <div className="arcade-card-body">
            <span className="arcade-card-badge">{game.badge}</span>
            <h3>{game.name}</h3>
            <p>{game.description}</p>
            <details className="arcade-card-controls"><summary> Commandes<span className="sr-only"> : {game.name}</span></summary><p>{game.controls}</p></details>
            <div className="arcade-card-footer">
              <span>{game.mode} · {plays[game.id] || 0} lancement{(plays[game.id] || 0) > 1 ? "s" : ""}</span>
              <button type="button" aria-label={`Jouer : ${game.name}`} onClick={event => choose(game, event.currentTarget)}><Play size={15} fill="currentColor" />Jouer</button>
            </div>
            <div className="kitt-card-links">{game.id === "stunt" && <a href="/kyronext-grand-tour-windows/">Version Windows ↗</a>}<a href="https://www.paypal.com/donate/?hosted_button_id=EHFTL4Y6975TU" target="_blank" rel="noopener noreferrer" className="kitt-project-donate" aria-label="Faire un don sur PayPal (nouvel onglet)">♡ Faire un don</a></div>
            {COLLECTION_LINKS[game.id] && <details className="kitt-collection-links" open={query.trim() ? true : undefined}><summary>Voir les 10 jeux de cette collection</summary><ul>{COLLECTION_LINKS[game.id].map(item => <li key={item.href}><a href={item.href} onClick={event => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
              event.preventDefault();
              choose({ ...game, src: item.href, name: item.name }, event.currentTarget);
            }}>{item.name} ↗</a></li>)}</ul></details>}
          </div>
        </article>)}
        {!visibleGames.length && <div className="arcade-no-results"><Search size={28} /><h3>{favoritesOnly && !favorites.length ? "Choisis tes favoris" : "Aucun jeu trouvé"}</h3><p>{favoritesOnly && !favorites.length ? "Utilise l’étoile sur une carte pour créer ta propre collection." : "Essaie un autre mot ou retire les filtres."}</p><button type="button" onClick={() => { setQuery(""); setGenre("Tout"); setFilter("all"); setFavoritesOnly(false); }}>Afficher toute la collection</button></div>}
      </div>
    </section>

    <aside className="arcade-credits"><ShieldCheck size={18} /><p><strong>À propos des droits et des crédits</strong><br />Ces jeux sont des créations de fans associées au projet KITT Franco-Belge. Knight Rider, KITT et KARR restent des marques et personnages appartenant à leurs ayants droit. Les jeux ne sont ni officiels ni affiliés aux détenteurs de ces droits. Les éléments tiers éventuels et leurs licences sont précisés dans les crédits du jeu concerné.</p><a href="/static/games/THIRD-PARTY-LICENSES.md">Crédits des moteurs <ExternalLink size={13} /></a><a href="/mentions-legales">Mentions légales <ExternalLink size={13} /></a></aside>
    <footer className="arcade-footer"><a href="/">← KITT Franco-Belge</a><span>BY MANIX · POUR LES FANS, PAR DES FANS</span></footer>
  </main>;
}
