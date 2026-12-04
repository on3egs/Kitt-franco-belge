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
  const level=panel.querySelector('#cedric-mic-vu');
  const boost=panel.querySelector('#cedric-mic-boost');
  const partial=panel.querySelector('#cedric-mic-partial');
  const squelch=panel.querySelector('#cedric-mic-squelch'), sqMode=panel.querySelector('#cedric-squelch-mode'), sqLabel=panel.querySelector('#cedric-squelch-value');
  const vuFactor=()=>boost?.checked?8.5:5;
  const level01=rms=>Math.min(1,rms*vuFactor());
  const above=(rms,adaptive)=>sqMode?.checked ? level01(rms)>Math.min(100,Math.max(0,Number(squelch?.value)||0))/100 : rms>adaptive*(boost?.checked?.88:1);
  function updateSquelch(){if(squelch)squelch.disabled=!sqMode?.checked;if(sqLabel)sqLabel.textContent=sqMode?.checked?squelch.value+' %':'Adaptatif';}
  squelch?.addEventListener('input',updateSquelch);sqMode?.addEventListener('change',updateSquelch);updateSquelch();
  const specialEndpoint=endpoint+'-live';
  let outputContext=null;
  const outputNodes=new Map();
  function prepOutput(){
    try{
      outputContext ||=new ac();
      void outputContext.resume().catch(()=>{});
      for(const player of document.querySelectorAll('audio')){
        if(outputNodes.has(player))continue;
        const src=outputContext.createMediaElementSource(player), gain=outputContext.createGain();
        gain.gain.value=1;src.connect(gain);gain.connect(outputContext.destination);
        outputNodes.set(player,gain);
      }
    } catch { /* Playback is independent; keep existing path if WebAudio is unavailable. */ }
  }
  function duck(on){
    for(const gain of outputNodes.values()){
      const param=gain.gain;
      const now=outputContext.currentTime;
      try{param.cancelScheduledValues(now);param.setTargetAtTime(on?.38:1,now,.032);}catch{param.value=on?.38:1;}
    }
  }
  function meter(t,rms){
    t.vu=(t.vu||0)*.77+rms*.23;
    const now=performance.now();
    if(level&&now-(t.vuAt||0)>80){
      level.value=level01(t.vu);
      t.vuAt=now;
    }
  }
  function clearSpecialDisplay(){
    if(level)level.value=0;
    if(partial)partial.textContent='';
    duck(false);
  }
  async function streamPost(op,session,body,signal){
    const headers={'Content-Type':'application/octet-stream'};
    if(session)headers['X-Kyronext-STT-Session']=session;
    const r=await fetch(specialEndpoint+'/'+op,{method:'POST',headers,body,signal,credentials:'omit'});
    if(!r.ok)throw Error(r.status===429?'Reconnaissance occupée.':'Reconnaissance interrompue.');
    return r.json();
  }
  function cancelStream(s){
    if(!s)return;
    s.cancelled=true;
    s.ctrl?.abort();
    if(s.id)void streamPost('cancel',s.id,new ArrayBuffer(0),AbortSignal.timeout(2000)).catch(()=>{});
  }
  function specialChunk(t,frames,size){
    const s=t.stream, pcm=clip({frames,size,rate:t.rate,boost:boost?.checked});
    if(!s||pcm.byteLength<3200)return;
    s.chain=s.chain.then(async()=>{
      if(active!==t||s.cancelled||s.failed)return;
      const op=s.id?'chunk':'open',ctrl=new AbortController();
      s.ctrl=ctrl;
      const timer=setTimeout(()=>ctrl.abort(),4500);
      try{
        const r=await streamPost(op,s.id,pcm,ctrl.signal);
        if(r.session)s.id=r.session;
        if(active!==t||s.cancelled){cancelStream(s);return;}
        if(partial)partial.textContent=r.partial?'En cours : '+r.partial:'';
      }catch{if(!s.cancelled)s.failed=true;}
      finally{clearTimeout(timer);s.ctrl=null;}
    });
  }
  function specialFeed(t,f,rms,playing){
    const ms=1000*f.length/t.rate;
    if(t.pending || t.finishing)return;
    const threshold=Math.max(playing?.018:.007,Math.min(.075,t.floor*(playing?4:2.8)));
    const loud=above(rms,threshold);
    if(!t.spoken){
      t.frames.push(f); t.size+=f.length;
      while(t.size>t.rate*.36&&t.frames.length>1)t.size-=t.frames.shift().length;
      if(!loud)t.floor=.96*t.floor+.04*rms;
      t.loud=loud?t.loud+ms:0;
      if(t.loud<(playing?155:90))return;
      t.spoken=true;t.stream={id:null,chain:Promise.resolve(),ctrl:null,failed:false,cancelled:false};
      t.total=t.size;t.quiet=0;
      expiry(t,7800);
      duck(playing);
      say(playing?'Spécial · je t’écoute pendant la réponse.':'Spécial · je t’écoute…');
      return;
    }
    t.frames.push(f); t.size+=f.length; t.total+=f.length;
    t.quiet=loud?0:t.quiet+ms;
    if(playing)duck(true);
    if(t.size>=t.rate*.40){
      specialChunk(t,t.frames,t.size);
      t.frames=[];t.size=0;
    }
    if(t.quiet>=650 || t.total>=t.rate*7.5)void finishSpecial(t);
  }
  async function finishSpecial(t){
    if(active!==t||t.finishing||!t.stream)return;
    t.finishing=true;clearTimeout(t.timer);
    const s=t.stream;
    specialChunk(t,t.frames,t.size);t.frames=[];t.size=0;
    duck(false);
    say('Spécial · finalise la phrase…');
    try{
      await s.chain;
      if(active!==t||s.cancelled)return;
      if(!s.id||s.failed)throw Error('Reconnaissance interrompue.');
      const ctrl=new AbortController();s.ctrl=ctrl;
      const tm=setTimeout(()=>ctrl.abort(),5000);
      let result;
      try{result=await streamPost('finish',s.id,new ArrayBuffer(0),ctrl.signal);}
      finally{clearTimeout(tm);s.ctrl=null;}
      if(active!==t||s.cancelled)return;
      t.stream=null;
      t.pending=String(result.text||'').trim();
      if(partial)partial.textContent='';
      if(!t.pending){reset(t);return;}
      say('Phrase prête · KITT termine de parler.');
      releaseSpecial(t);
    }catch{
      if(active!==t)return;
      cancelStream(s);t.stream=null;
      reset(t);say('Transcription interrompue. Spécial reste actif.');
    }
  }
  function releaseSpecial(t){
    if(active!==t||!t.pending)return;
    if(chatBusy||audible()){
      clearTimeout(t.releaseTimer);
      t.releaseTimer=setTimeout(()=>releaseSpecial(t),120);
      return;
    }
    const question=t.pending;t.pending='';
    reset(t);
    if(!sendVoice(question))say('Phrase non envoyée : KITT est occupé ou tu écris déjà.');
  }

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
      clearTimeout(t.releaseTimer);
      cancelStream(t.stream);
      t.controller?.abort();
      closeHardware(t);
      t.frames.length = 0;
    }
    clearSpecialDisplay();
    lower();
    say(message);
  }
  function expiry(t, ms) {
    clearTimeout(t.timer);
    t.timer = setTimeout(() => {
      if (t !== active) return;
      if(t.mode==='special'&&t.stream)void finishSpecial(t);
      else if (t.mode === 'standard' && t.size >= t.rate * .12) void transcribe(t);
      else stop('Micro coupé après inactivité.');
    }, ms);
  }
  function reset(t) {
    if (active !== t) return;
    t.frames = []; t.size = 0; t.loud = 0; t.quiet = 0; t.spoken = false; t.busy = false; t.finishing=false; t.pending='';
    t.media?.getAudioTracks().forEach(x => { x.enabled = t.mode==='special' || (!chatBusy && !audible()); });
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
      let v=sum/Math.max(1,count);
      if(t.boost)v=Math.tanh(v*1.65);
      pcm.setInt16(i*2,Math.round(32767*Math.max(-1,Math.min(1,v))),true);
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
    const body = clip({...t,boost:boost?.checked});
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
    const f=new Float32Array(e.inputBuffer.getChannelData(0));
    let power=0;for(const x of f)power+=x*x;
    const rms=Math.sqrt(power/f.length);meter(t,rms);
    if(t.mode==='special'){specialFeed(t,f,rms,audible());return;}
    const blocked=chatBusy||audible();
    t.media.getAudioTracks().forEach(x => { x.enabled=!blocked; });
    if(blocked) {
      t.frames=[]; t.size=t.loud=t.quiet=0; t.spoken=false;
      return;
    }
    const dt=1000*f.length/t.rate;
    if(t.mode!=='standard'){
      const loud=above(rms,Math.max(.007,Math.min(.07,t.floor*2.8)));
      if(!t.spoken) {
        if(!loud)t.floor=.96*t.floor+.04*rms;
        t.loud=loud?t.loud+dt:0;
        if(t.loud>=100){t.spoken=true; say('Je t’écoute…'); expiry(t,8000);}
      }
      if(t.spoken)t.quiet=loud?0:t.quiet+dt;
    }
    t.frames.push(f); t.size+=f.length;
    if(t.mode!=='standard'&&!t.spoken){
      while(t.size>t.rate*.42 && t.frames.length>1)t.size-=t.frames.shift().length;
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
    if ((mode!=='special'&&chatBusy) || (!chatBusy&&send.disabled)) { say('Attends que la liaison avec KITT soit prête.'); return; }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !ac) {
      say('Micro indisponible dans ce navigateur. Tu peux toujours écrire.');return;
    }
    stop();
    const t={mode, frames:[],size:0,floor:.003,awakeUntil:0,rate:0};
    active=t;lower();say('Autorisation du micro…');
    try {
      if(mode==='special')prepOutput();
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
  document.addEventListener('kyronex:chat-start',()=>{chatBusy=true;if(active?.mode!=='special')active?.media?.getAudioTracks().forEach(x=>{x.enabled=false;});});
  document.addEventListener('kyronex:chat-idle',()=>{
    chatBusy=false;audioUntil=performance.now()+400;
    const t=active;
    if(t) {
      if(t.mode==='special'){if(t.pending)releaseSpecial(t);else if(!t.stream&&!t.finishing)reset(t);}
      else if(t.mode==='wake')reset(t);
      else if(!t.busy)stop('Micro coupé pendant la réponse de KITT.');
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stop('Micro coupé : la page n’est plus visible.');});
  window.addEventListener('pagehide',()=>{if(active)stop();});
})();