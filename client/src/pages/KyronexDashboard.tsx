import { useEffect, useRef, useState } from "react";
import "./KyronexDashboard.css";

const units = [
  { name:"K.A.R.R.", code:"01", role:"Unité autonome", spec:"KARR · ORIN NX 16 GB", href:"https://karr.kitt-franco-belge.be", sound:"hover_karr.mp3", announcement:"Unité K.A.R.R. Pseudo KARR. Jetson Orin NX, 16 gigaoctets.", tone:"amber", icon:"◈", online:true },
  { name:"K.I.T.T.", code:"02", role:"Assistant embarqué", spec:"KITT · ORIN NANO 8 GB", href:"", sound:"hover_kitt.mp3", announcement:"Unité KITT. Pseudo KITT. Jetson Orin Nano, 8 gigaoctets.", tone:"cyan", icon:"⬡", online:true },
  { name:"SUPER K.I.T.T. V3", code:"03", role:"Nœud principal", spec:"AGX ORIN · NEURAL NODE", href:"https://kitt.kitt-franco-belge.be", sound:"hover_kitt.mp3", announcement:"Super KITT version 3, propriétaire Manix. Jetson AGX Orin.", tone:"red", icon:"✦", online:true },
  { name:"KARR DE DADOO", code:"04", role:"Accès distant", spec:"JETSON ORIN NX · REMOTE ACCESS", href:"https://karr-dadoo.kitt-franco-belge.be/?ai=karr_dadoo", sound:"hover_karr.mp3", announcement:"KARR de Dadoo, propriétaire Dadoo. Jetson Orin NX, mémoire non précisée.", tone:"violet", icon:"◎", online:true },
  { name:"K-4000", code:"05", role:"Unité expérimentale", spec:"KYRONEX · FRANK / KR-95", href:"https://k4000.kitt-franco-belge.be", sound:"hover_kitt.mp3", announcement:"K-4000, propriétaire Frank, pseudo KR-95. Modèle Jetson non renseigné.", tone:"blue", icon:"◇", online:true },
  { name:"K.I.T.T. PASCAL", code:"06", role:"Assistant embarqué", spec:"ORIN NANO 8 GB · NEMOTRON", href:"https://kitt-pascal.kitt-franco-belge.be", sound:"hover_kitt.mp3", announcement:"KITT Pascal, propriétaire Pascal. Jetson Orin Nano, 8 gigaoctets.", tone:"cyan", icon:"⌘", online:true },
  { name:"JO KNIGHT RIDER", code:"07", role:"Simulation de configuration", spec:"KITT / KARR · JETSON À COMPARER", href:"#", sound:"hover_kitt.mp3", announcement:"Simulation Jo Knight Rider. Choix du profil KITT ou KARR, du Jetson et de la famille LLM. Rien n'est configuré sur le matériel.", tone:"muted", icon:"◌", online:false },
  { name:"HERVÉ DE PASCAL-K.", code:"08", role:"Simulation de configuration", spec:"PROFILS LLM · COMPARATIF JETSON", href:"#", sound:"hover_karr.mp3", announcement:"Simulation Hervé de Pascal K. Comparez les Jetson Orin Nano, Orin NX et AGX Orin, puis choisissez un profil KITT ou KARR. Aucun changement matériel n'est appliqué.", tone:"muted", icon:"◌", online:false },
];

export default function KyronexDashboard() {
  const [booting, setBooting] = useState(true);
  const [linking, setLinking] = useState("");
  const [constructionUnit, setConstructionUnit] = useState<typeof units[number] | null>(null);
  const [buildConfig, setBuildConfig] = useState({ owner: "À choisir", assistant: "KITT", jetson: "À comparer", llm: "À choisir" });
  const navigationTimer = useRef<number | undefined>(undefined);
  const hoverTimer = useRef<number | undefined>(undefined);
  const speechRequest = useRef<AbortController | undefined>(undefined);
  const speechAudio = useRef<HTMLAudioElement | undefined>(undefined);
  const speechCache = useRef(new Map<string, string>());
  useEffect(() => {
    const timer = window.setTimeout(() => setBooting(false), 3600);
    return () => {
      window.clearTimeout(timer);
      if (navigationTimer.current) window.clearTimeout(navigationTimer.current);
      if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
      speechRequest.current?.abort();
      speechAudio.current?.pause();
      speechCache.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  const stopHoverSpeech = () => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    speechRequest.current?.abort();
    speechRequest.current = undefined;
    if (speechAudio.current) { speechAudio.current.pause(); speechAudio.current.currentTime = 0; }
  };
  const announceUnit = (unit: typeof units[number]) => {
    stopHoverSpeech();
    hoverTimer.current = window.setTimeout(() => {
      const cachedUrl = speechCache.current.get(unit.code);
      const controller = new AbortController();
      speechRequest.current = controller;
      const audioUrl = cachedUrl
        ? Promise.resolve(cachedUrl)
        : fetch("https://kitt.kitt-franco-belge.be/api/tts/manix", {
            method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
            body: JSON.stringify({ text: unit.announcement, model_id: "eleven_v3", voice_settings: { stability: 0.55, similarity_boost: 0.85, style: 0.12, use_speaker_boost: true } }),
          }).then((response) => response.ok ? response.blob() : Promise.reject())
            .then((blob) => { const url = URL.createObjectURL(blob); speechCache.current.set(unit.code, url); return url; });
      audioUrl.then((url) => {
        if (controller.signal.aborted) return;
        const audio = new Audio(url);
        audio.volume = 0.88;
        speechAudio.current = audio;
        return audio.play();
      }).catch(() => undefined);
    }, 380);
  };
  const playSfx = (file: string) => { const audio = new Audio(`/kyronex/${file}`); audio.volume = 0.08; audio.play().catch(() => undefined); };
  const connect = (event: React.MouseEvent<HTMLAnchorElement>, unit: typeof units[number]) => {
    event.preventDefault();
    stopHoverSpeech();
    if (!unit.online) { setConstructionUnit(unit); return; }
    setLinking(unit.name);
    try {
      const context = new AudioContext();
      [220,277,370,494,659].forEach((frequency,i) => {
        const osc=context.createOscillator(), gain=context.createGain(), start=context.currentTime+i*.2;
        osc.type=i%2?"triangle":"sine"; osc.frequency.value=frequency;
        gain.gain.setValueAtTime(.0001,start); gain.gain.exponentialRampToValueAtTime(.035,start+.025);
        gain.gain.exponentialRampToValueAtTime(.0001,start+.27); osc.connect(gain).connect(context.destination);
        osc.start(start); osc.stop(start+.3);
      });
      window.setTimeout(() => void context.close(),1800);
    } catch {}
    navigationTimer.current=window.setTimeout(()=>{window.location.href=unit.href},3600);
  };
  const closeConstruction = () => setConstructionUnit(null);
  const updateBuildConfig = (key: keyof typeof buildConfig, value: string) => setBuildConfig((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    if (!constructionUnit) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") closeConstruction(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [constructionUnit]);
  return <main className={"kx-dashboard " + (booting ? "kx-starting" : "kx-ready")}>
    <div className="kx-ambient" aria-hidden="true"><span/><span/><span/></div>
    {booting&&<div className="kx-boot" role="status" aria-label="Initialisation de Kyronex"><div className="kx-boot-panel">
      <div className="kx-boot-emblem"><span className="kx-belgian-flag" role="img" aria-label="Drapeau belge"><i></i><i></i><i></i></span><i/></div><p>KYRONEX <b>///</b> INITIALISATION</p>
      <div className="kx-boot-track"><i/></div><small>ACQUISITION DU SIGNAL · BELGIQUE</small>
    </div></div>}
    {!!linking&&<div className="kx-link" role="status" aria-live="polite"><div className="kx-link-panel">
      <div className="kx-link-icon"><span>⌁</span><i/></div><p className="kx-eyebrow">LIAISON SÉCURISÉE · EN COURS</p>
      <h2>{linking}</h2><p className="kx-link-copy">Établissement du canal avec l’ordinateur de la Fondation.</p>
      <div className="kx-handshake"><span>IDENTITÉ VÉRIFIÉE</span><span>CANAL CHIFFRÉ</span><span>CONNEXION ACCEPTÉE</span></div>
      <div className="kx-link-track"><i/></div>
    </div></div>}
    {constructionUnit&&<div className={`kx-build-overlay kx-build-${constructionUnit.code}`} role="dialog" aria-modal="true" aria-labelledby="kx-build-title" onMouseDown={event=>{if(event.target===event.currentTarget)closeConstruction();}}>
      <section className="kx-build-panel">
        <button className="kx-build-close" type="button" onClick={closeConstruction} aria-label="Fermer">×</button>
        <div className="kx-build-top"><span>KYRONEX // ENGINEERING BAY</span><span><i/> SIMULATION · 26 NOV. 2026</span></div>
        <div className="kx-build-sigil" aria-hidden="true"><i/><b>{constructionUnit.code === "07" ? "K" : "G"}</b></div>
        <p className="kx-build-kicker">UNIT {constructionUnit.code} · CONFIGURATION EN ÉTUDE</p>
        <h2 id="kx-build-title">{constructionUnit.name}</h2>
        <p className="kx-build-message">On fait avancer l’étude : compare les profils KITT et KARR, les Jetson disponibles et les familles de LLM avant de retenir une configuration.</p>
        <div className="kx-build-console" aria-live="polite">
          {["PROFIL // KITT ou KARR, comportement à choisir", "PROPRIÉTAIRE // Dadoo · Virginie · KR-95", "JETSON // Orin Nano 8 Go · Orin NX 16 Go · AGX Orin", "LLM // Qwen · Gemma · Nemotron, version à valider"].map((line,index)=><p key={line} style={{animationDelay:`${index*180}ms`}}><b>{String(index+1).padStart(2,"0")}</b> {line}<i/></p>)}
        </div>
        <div className="kx-build-config" aria-label="Options de la simulation">
          <label>PROPRIÉTAIRE<select value={buildConfig.owner} onChange={(event)=>updateBuildConfig("owner",event.target.value)}><option>À choisir</option><option>Dadoo</option><option>Virginie</option><option>KR-95</option></select></label>
          <label>PROFIL IA<select value={buildConfig.assistant} onChange={(event)=>updateBuildConfig("assistant",event.target.value)}><option>KITT</option><option>KARR</option></select></label>
          <label>JETSON À ÉTUDIER<select value={buildConfig.jetson} onChange={(event)=>updateBuildConfig("jetson",event.target.value)}><option>À comparer</option><option>Orin Nano · 8 Go</option><option>Orin NX · 16 Go</option><option>AGX Orin · mémoire à confirmer</option></select></label>
          <label>FAMILLE LLM<select value={buildConfig.llm} onChange={(event)=>updateBuildConfig("llm",event.target.value)}><option>À choisir</option><option>Qwen</option><option>Gemma</option><option>Nemotron</option></select></label>
        </div>
        <p className="kx-build-summary" aria-live="polite">Simulation : {buildConfig.assistant} · {buildConfig.owner} · {buildConfig.jetson} · {buildConfig.llm}</p>
        <p className="kx-build-patience">Étude uniquement : ces sélections ne pilotent aucun Jetson et ne téléchargent aucun modèle. La version précise du LLM et la mémoire restent à confirmer.</p>
        <div className="kx-build-progress"><span>ÉTUDE DE CONFIGURATION</span><b>SIMULATION ACTIVE</b><i><em/></i></div>
        <button className="kx-build-return" type="button" onClick={closeConstruction}>RETOUR AU RÉSEAU <span>↗</span></button>
      </section>
    </div>}
    <div className="kx-frame">
      <header className="kx-topbar">
        <a className="kx-brand" href="/kyronex/" aria-label="Kyronex, accueil"><span className="kx-brand-mark">K<span>X</span></span><span className="kx-brand-name">KYRONEX<small>KNIGHT INDUSTRIES · BELGIUM</small></span></a>
        <div className="kx-top-status"><span className="kx-live"><i/> SYSTÈME OPÉRATIONNEL</span><span className="kx-top-divider"/><span className="kx-clock">RÉSEAU // 08 NŒUDS</span></div>
        <a className="kx-top-link" href="/">SITE KITT <span>↗</span></a>
      </header>
      <section className="kx-intro" aria-labelledby="kx-title">
        <div className="kx-intro-copy">
          <p className="kx-eyebrow"><span className="kx-eyebrow-line"/> TERMINAL D’ACCÈS NEURONAL <span className="kx-eyebrow-id">KX / 03.08</span></p>
          <a href="https://www.paypal.com/donate/?hosted_button_id=EHFTL4Y6975TU" target="_blank" rel="noopener noreferrer" className="kitt-project-donate" aria-label="Faire un don sur PayPal (nouvel onglet)">♡ Faire un don</a><h1 id="kx-title">LA ROUTE<br/><em>VOUS ATTEND.</em></h1>
          <p className="kx-lead">Choisissez votre unité. La liaison sécurisée s’établit en quelques secondes.</p>
          <a className="kx-scroll-cue" href="#kx-units"><span>↓</span> SÉLECTIONNER UNE UNITÉ</a>
        </div>
        <div className="kx-hero-visual" aria-hidden="true">
          <div className="kx-hero-halo"/><div className="kx-hero-orbit kx-orbit-one"/><div className="kx-hero-orbit kx-orbit-two"/>
          <div className="kx-hero-crosshair kx-crosshair-a"/><div className="kx-hero-crosshair kx-crosshair-b"/>
          <div className="kx-hero-label kx-label-top">PONTIAC FIREBIRD <b>82</b></div>
          <img src="/kyronex/kitt-car.png" alt="" className="kx-car-art"/><div className="kx-scanline"/>
          <div className="kx-hero-label kx-label-bottom"><span>VEHICLE SYSTEM</span><b>100% <i>●</i></b></div>
          <div className="kx-hero-coordinates">39° 06′ N<br/>77° 09′ W</div>
        </div>
        <div className="kx-intro-index"><span>01</span><i/><span>09</span></div>
      </section>
      <section className="kx-units-section" id="kx-units" aria-labelledby="kx-units-title">
        <div className="kx-section-heading">
          <div><p className="kx-eyebrow">RÉSEAU KYRONEX <span className="kx-eyebrow-id">/ SÉLECTION</span></p><h2 id="kx-units-title">Choisissez votre <em>unité</em></h2></div>
          <p className="kx-section-note"><span className="kx-section-count">06</span> UNITÉS DISPONIBLES<br/><span>02 EN PRÉPARATION</span></p>
          <p className="kx-hover-hint"><i>◉</i> SURVOLEZ UNE UNITÉ <b>·</b> ANNONCE MANIX HD</p>
        </div>
        <div className="kx-grid">{units.map(unit=>unit.code==="02" ? <article key={unit.code} className="kx-card kx-tone-cyan kx-kitt-02" aria-labelledby="kx-kitt-02-title"><div className="kx-card-head"><span className="kx-card-number">UNITÉ <b>02</b></span><span className="kx-card-state"><i/>Accès web en préparation</span></div><div className="kx-card-core" aria-hidden="true"><span className="kx-card-glyph">⬡</span></div><div className="kx-card-copy"><p>Assistant embarqué</p><h3 id="kx-kitt-02-title">K.I.T.T.</h3><span>KITT · ORIN NANO 8 GO</span><p className="kx-card-message">Accès disponible sur le réseau local uniquement.</p></div><div className="kx-card-footer"><span>Pas encore de lien public</span><b aria-hidden="true">···</b></div></article> : <a className={`kx-card kx-tone-${unit.tone}${unit.online?"":" kx-card-offline"}`} href={unit.href}
          target={unit.online?"_blank":undefined} rel={unit.online?"noreferrer":undefined}
          aria-label={unit.online?`Ouvrir ${unit.name}, ${unit.role}`:`Ouvrir la simulation de configuration ${unit.name}`} aria-disabled={!unit.online}
          onClick={event=>connect(event,unit)} onMouseEnter={()=>{if(unit.online)playSfx(unit.sound);announceUnit(unit)}} onMouseLeave={stopHoverSpeech} onFocus={()=>announceUnit(unit)} onBlur={stopHoverSpeech} key={unit.code}>
          <div className="kx-card-head"><span className="kx-card-number">UNITÉ <b>{unit.code}</b></span><span className="kx-card-state"><i/>{unit.online?"EN LIGNE":"BIENTÔT"}</span></div>
          <div className="kx-card-core"><span className="kx-card-glyph">{unit.icon}</span><span className="kx-card-arrow">↗</span></div>
          <div className="kx-card-copy"><p>{unit.role}</p><h3>{unit.name}</h3><span>{unit.spec}</span>{unit.code==="07" ? <><span className="kx-unit-stage" style={{display:"inline-block",margin:".5rem 0 0",padding:".23rem .52rem",border:"1px solid currentColor",borderRadius:"999px",color:"#c4f7ff",fontSize:".74rem",lineHeight:1.2,fontWeight:650,letterSpacing:"normal",textTransform:"none"}}>En cours de préparation</span><p className="kx-card-message">« T’inquiète pas, ça avance. »</p></> : unit.code==="08" ? <><span className="kx-unit-stage" style={{display:"inline-block",margin:".5rem 0 0",padding:".23rem .52rem",border:"1px solid currentColor",borderRadius:"999px",color:"#ffe8ad",fontSize:".74rem",lineHeight:1.2,fontWeight:650,letterSpacing:"normal",textTransform:"none"}}>Presque prêt</span><p className="kx-card-message">« J’arrive bientôt, je suis presque terminé. »</p></> : null}</div>
          <div className="kx-card-footer"><span>{unit.online?"ÉTABLIR LA LIAISON":"OUVRIR LA SIMULATION"}</span><b>{unit.online?"→":"···"}</b></div>
        </a>)}
        <style>{".kx-card .kx-card-copy .kx-card-message{display:block;margin:.55rem 0 0;color:#e3e7ed;font-size:.81rem;font-weight:450;line-height:1.45;letter-spacing:normal;text-transform:none;white-space:normal}.kx-kitt-02,.kx-momo{cursor:default}.kx-kitt-02 .kx-card-state,.kx-momo .kx-card-state,.kx-momo .kx-card-copy h3{text-transform:none}.kx-kitt-02 .kx-card-state i,.kx-momo .kx-card-state i{animation:none}.kx-momo-gear{display:inline-block;transform-origin:50% 50%;animation:kx-momo-turn 4s ease-in-out 2}@keyframes kx-momo-turn{0%,55%{transform:rotate(0)}100%{transform:rotate(180deg)}}@media(prefers-reduced-motion:reduce){.kx-momo-gear{animation:none}}"}</style>
        <article className="kx-card kx-tone-amber kx-momo" aria-labelledby="kx-momo-title"><div className="kx-card-head"><span className="kx-card-number">UNITÉ <b>09</b></span><span className="kx-card-state"><i/>Travaux en cours</span></div><div className="kx-card-core" aria-hidden="true"><span className="kx-card-glyph kx-momo-gear">⚙</span></div><div className="kx-card-copy"><p>Nouvelle unité</p><h3 id="kx-momo-title">Cédric Momo Rider</h3><span>Jetson Orin NX 16 Go</span><p className="kx-card-message">« Eh oh Cédric, sois un peu patient. Je suis même pas encore né. »</p></div><div className="kx-card-footer"><span>Pas encore de liaison</span><b aria-hidden="true">···</b></div></article>
        </div>
      </section>
      <footer className="kx-footer"><span><b>KYRONEX</b> · ACCÈS AUX UNITÉS</span><span>RÉSEAU SÉCURISÉ <i/> VERSION 3.0</span></footer>
    </div>
  </main>;
}
