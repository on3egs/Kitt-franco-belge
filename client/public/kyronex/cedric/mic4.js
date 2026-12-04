(() => {
  'use strict';
  const panel = document.querySelector('#cedric-mic');
  if (!panel) return;
  const form = document.querySelector('form');
  const field = form?.querySelector('textarea');
  const send = form?.querySelector('[type=submit]');
  const state = panel.querySelector('[role=status]');
  const buttons = [...panel.querySelectorAll('[data-mic]')];
  if (!form || !field || !send || !state) return;
  const endpoint = 'https://cedric-chat.kitt-franco-belge.be/stt';
  const ac = window.AudioContext || window.webkitAudioContext;
  let active = null, chatBusy = false, audioUntil = 0;
  const say = s => { if (state.textContent !== s) state.textContent = s; };
  const hints = {
    standard: 'Standard actif · clique à nouveau pour envoyer.',
    auto: 'Auto actif · parle, puis marque une pause.',
    wake: 'Wake Up actif · commence par « KITT ».',
    special: 'Spécial actif · conversation mains libres.'
  };
  const lower = () => buttons.forEach(b => b.setAttribute('aria-pressed', String(active?.mode === b.dataset.mic)));
  const audible = () => performance.now() < audioUntil || [...document.querySelectorAll('audio')].some(a => !a.paused && !a.ended);
  function closeHardware(t) {
    t.media?.getTracks().forEach(x => x.stop());
    if (t.proc) t.proc.onaudioprocess = null;
    [t.src, t.proc, t.gain].forEach(n => { try { n?.disconnect(); } catch {} });
    if (t.ctx && t.ctx.state !== 'closed') void t.ctx.close().catch(() => {});
    t.src = t.proc = t.gain = t.ctx = t.media = null;
  }
  function stop(message = 'Micro coupé.') {
    const t = active;
    active = null;
    if (t) {
      clearTimeout(t.timer);
      t.controller?.abort();
      closeHardware(t);
      t.frames.length = 0;
    }
    lower();
    say(message);
  }
  function expiry(t, ms) {
    clearTimeout(t.timer);
    t.timer = setTimeout(() => {
      if (t !== active) return;
      if (t.mode === 'standard' && t.size >= t.rate * .12) void transcribe(t);
      else stop('Micro coupé après inactivité.');
    }, ms);
  }
  function reset(t) {
    if (active !== t) return;
    t.frames = []; t.size = 0; t.loud = 0; t.quiet = 0; t.spoken = false; t.busy = false;
    t.media?.getAudioTracks().forEach(x => { x.enabled = !chatBusy && !audible(); });
    expiry(t, t.mode === 'special' ? 30000 : t.mode === 'standard' ? 8000 : 60000);
    say(t.mode === 'wake' && t.awakeUntil > Date.now() ? 'KITT détecté · dis ta question.' : hints[t.mode]);
  }
  function clip(t) {
    const input = new Float32Array(t.size); let n = 0;
    for (const f of t.frames) { input.set(f,n); n += f.length; }
    const length = Math.min(128000, Math.floor(n * 16000 / t.rate));
    const pcm = new DataView(new ArrayBuffer(length * 2));
    for (let i=0; i<length; i++) {
      const lo = Math.floor(i*t.rate/16000), hi = Math.max(lo+1,Math.floor((i+1)*t.rate/16000));
      let sum = 0, count = 0;
      for(let j=lo; j<hi && j<n; j++){sum+=input[j];count++;}
      pcm.setInt16(i*2,Math.round(32767*Math.max(-1,Math.min(1,sum/Math.max(1,count)))),true);
    }
    return pcm.buffer;
  }
  function sendVoice(msg) {
    if (!msg || chatBusy || send.disabled) return false;
    if (field.value.trim()) return false;
    field.value = msg.slice(0,500);
    form.requestSubmit(send);
    return true;
  }
  async function transcribe(t) {
    if (active !== t || t.busy || !t.rate) return;
    if (t.size < t.rate * .12) { if(t.mode==='standard') stop('Enregistrement trop court.'); return; }
    const body = clip(t);
    t.frames = []; t.size = 0; t.busy = true; clearTimeout(t.timer);
    if (t.mode === 'standard' || t.mode === 'auto') closeHardware(t);
    else t.media.getAudioTracks().forEach(x => { x.enabled = false; });
    const ctrl = new AbortController();
    t.controller = ctrl;
    const timeout = setTimeout(() => ctrl.abort(),10000);
    say('Transcription sur le Jetson…');
    try {
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body,signal:ctrl.signal,credentials:'omit'});
      if (active !== t || ctrl.signal.aborted) return;
      if (!r.ok) throw Error(r.status===429?'KITT est occupé, réessaie dans quelques instants.':'Transcription momentanément indisponible.');
      const result = await r.json();
      if (active !== t || ctrl.signal.aborted) return;
      let phrase = typeof result.text === 'string' ? result.text.trim() : '';
      if (t.mode === 'wake' && phrase) {
        const wake = /^(?:(?:bonjour|salut|hey|dis)\s+)?(?:kitt|kit|keith|kyronext|kironext)(?=$|[\s\p{P}])(?:[\s\p{P}]*)/iu;
        if (wake.test(phrase)) {
          phrase = phrase.replace(wake,'').trim();
          if (!phrase) { t.awakeUntil=Date.now()+6000; reset(t); return; }
        } else if (Date.now() > t.awakeUntil) { reset(t); return; }
        t.awakeUntil = 0;
      }
      if (!phrase) {
        if (t.mode==='standard' || t.mode==='auto') stop('Aucune phrase reconnue. Réessaie.');
        else reset(t);
        return;
      }
      const sent = sendVoice(phrase);
      if (t.mode==='standard' || t.mode==='auto') stop(sent?'Phrase envoyée · micro coupé.':'Phrase non envoyée : KITT est occupé ou tu écris déjà.');
      else if (!sent) { reset(t); say('Phrase non envoyée : KITT est occupé ou tu écris déjà.'); }
      else { say('Phrase envoyée · le micro attend la réponse.'); }
    } catch (e) {
      if (active === t) stop(e.name==='AbortError'?'La transcription a expiré. Réactive le micro.':e.message);
    } finally { clearTimeout(timeout); t.controller=null; }
  }
  function handle(t,e) {
    if(active!==t || t.busy || document.hidden) return;
    const blocked=chatBusy||audible();
    t.media.getAudioTracks().forEach(x => { x.enabled=!blocked; });
    if(blocked) {
      t.frames=[]; t.size=t.loud=t.quiet=0; t.spoken=false;
      return;
    }
    const f=new Float32Array(e.inputBuffer.getChannelData(0));
    const dt=1000*f.length/t.rate;
    if(t.mode!=='standard'){
      let power=0; for(const x of f)power+=x*x;
      const rms=Math.sqrt(power/f.length), loud=rms>Math.max(.009,Math.min(.07,t.floor*3));
      if(!t.spoken) {
        if(!loud)t.floor=.96*t.floor+.04*rms;
        t.loud=loud?t.loud+dt:0;
        if(t.loud>=100){t.spoken=true; say('Je t’écoute…'); expiry(t,8000);}
      }
      if(t.spoken)t.quiet=loud?0:t.quiet+dt;
    }
    t.frames.push(f); t.size+=f.length;
    if(t.mode!=='standard'&&!t.spoken){
      while(t.size>t.rate*.30 && t.frames.length>1)t.size-=t.frames.shift().length;
      return;
    }
    if(t.size>=t.rate*7.7 || (t.spoken && t.quiet>=700))void transcribe(t);
  }
  async function start(mode){
    if (active?.mode===mode) {
      if (mode==='standard' && active.rate && !active.busy) void transcribe(active);
      else stop();
      return;
    }
    if (chatBusy || send.disabled) { say('Attends que la liaison avec KITT soit prête.'); return; }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !ac) {
      say('Micro indisponible dans ce navigateur. Tu peux toujours écrire.');return;
    }
    stop();
    const t={mode, frames:[],size:0,floor:.003,awakeUntil:0,rate:0};
    active=t;lower();say('Autorisation du micro…');
    try {
      const ctx=new ac();t.ctx=ctx;void ctx.resume().catch(()=>{});
      const media=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if(active!==t||document.hidden){media.getTracks().forEach(x=>x.stop());if(active===t)stop();return;}
      t.media=media;
      await ctx.resume();
      if(active!==t)return;
      t.rate=ctx.sampleRate;t.src=ctx.createMediaStreamSource(media);t.proc=ctx.createScriptProcessor(2048,1,1);
      t.gain=ctx.createGain();t.gain.gain.value=0;
      t.proc.onaudioprocess=e=>handle(t,e);
      t.src.connect(t.proc);t.proc.connect(t.gain);t.gain.connect(ctx.destination);
      media.getTracks().forEach(x=>x.addEventListener('ended',()=>{if(active===t)stop('Micro déconnecté.');},{once:true}));
      reset(t);
    } catch (e) {
      if(active===t)stop(e.name==='NotAllowedError'?'Autorise le micro dans le navigateur, puis réessaie.':'Impossible d’ouvrir le micro. Tu peux toujours écrire.');
    }
  }
  buttons.forEach(b=>b.addEventListener('click',()=>void start(b.dataset.mic)));
  document.addEventListener('kyronex:chat-start',()=>{chatBusy=true;active?.media?.getAudioTracks().forEach(x=>{x.enabled=false;});});
  document.addEventListener('kyronex:chat-idle',()=>{
    chatBusy=false;audioUntil=performance.now()+400;
    const t=active;
    if(t) {
      if(t.mode==='wake' || t.mode==='special')reset(t);
      else if(!t.busy)stop('Micro coupé pendant la réponse de KITT.');
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stop('Micro coupé : la page n’est plus visible.');});
  window.addEventListener('pagehide',()=>{if(active)stop();});
})();