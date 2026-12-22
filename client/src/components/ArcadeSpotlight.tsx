import "./ArcadeSpotlight.css";

const games = [
  {
    number: "01",
    title: "Battle of Tanks",
    type: "COMBAT · 3D",
    description: "Choisis ton pilote, tiens face aux vagues ennemies et mène les missions du K-4000.",
    href: "/static/games/battle-of-tanks/",
    action: "Préparer le combat",
    className: "arcade-spotlight-tanks",
  },
  {
    number: "02",
    title: "Knight Racer",
    type: "STUNT RACING · GRAND TOUR",
    description: "Prends le volant de KITT ou KARR et lance-toi sur les circuits du Grand Tour.",
    href: "/kitt-stunt-racing/",
    action: "Choisir un circuit",
    className: "arcade-spotlight-racer",
  },
] as const;

export default function ArcadeSpotlight() {
  return (
    <section className="arcade-spotlight" aria-labelledby="arcade-spotlight-title">
      <div className="arcade-spotlight-heading">
        <div>
          <span>KYRONEXT ARCADE · À VOUS DE JOUER</span>
          <h2 id="arcade-spotlight-title">Deux façons de prendre le volant.</h2>
        </div>
        <a className="arcade-spotlight-all" href="/jeux/">
          Voir toute l’arcade <span aria-hidden="true">↗</span>
        </a>
      </div>
      <div className="arcade-spotlight-grid">
        {games.map((game) => (
          <a className={`arcade-spotlight-card ${game.className}`} href={game.href} key={game.number}>
            {game.className === "arcade-spotlight-tanks" ? (
              <svg className="arcade-spotlight-art arcade-tank-art" viewBox="0 0 300 180" aria-hidden="true">
                <path d="M34 128h218l19 18H20z" fill="#182632" stroke="#b2bdc7" strokeWidth="3" />
                <path d="M50 119h186l14 28H37z" fill="#334655" stroke="#dce4e8" strokeWidth="3" />
                <path d="M82 112l24-34h90l31 34v13H74z" fill="#536776" stroke="#e8eef0" strokeWidth="3" />
                <path d="M117 77l21-18h43l18 18z" fill="#788b95" stroke="#e8eef0" strokeWidth="3" />
                <path d="M154 67V43h99v12h-84v10" fill="#9aadb3" stroke="#ecf4f3" strokeWidth="3" />
                <path d="M42 133h25m13 0h25m14 0h25m14 0h25m14 0h25m12 0h20" stroke="#74d8d1" strokeWidth="5" />
                <path d="M197 96h22m-115 0h18" stroke="#ff5368" strokeWidth="5" />
                <circle cx="164" cy="43" r="5" fill="#ff5368" />
              </svg>
            ) : (
              <img
                className="arcade-spotlight-art arcade-racer-art"
                src="/kitt-stunt-racing/assets/garage-kitt.webp?v=20261222-v16-cinema"
                alt=""
                loading="lazy"
                decoding="async"
              />
            )}
            <span className="arcade-spotlight-number">{game.number} / {game.type}</span>
            <strong>{game.title}</strong>
            <span className="arcade-spotlight-description">{game.description}</span>
            <span className="arcade-spotlight-action">
              {game.action} <span aria-hidden="true">→</span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
