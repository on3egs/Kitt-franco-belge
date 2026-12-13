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
  let autoAttempted=false, permissionCheck=false;
  const simple=()=>document.body.dataset.stage==='kyronext+';
  async function autoSpecial(){
    if(!simple()||active||autoAttempted||permissionCheck||send.disabled||document.hidden)return;
    if(!navigator.permissions?.query)return;
    permissionCheck=true;
    try{
      const p=await navigator.permissions.query({name:'microphone'});
      if(p.state!=='granted'||active||autoAttempted||!simple()||document.hidden||send.disabled)return;
      autoAttempted=true;
      void start('special',{automatic:true});
    }catch{}finally{permissionCheck=false;}
  }
  // A page gesture may unlock output, but only a mic control can request new microphone permission.
  document.addEventListener('pointerup',e=>{if(simple()&&e.isTrusted)prepOutput();},{capture:true,passive:true});

  const say = s => { if (state.textContent !== s) state.textContent = s; };
  const hints = {
    standard: 'Standard actif · clique à nouveau pour envoyer.',
    auto: 'Auto actif · parle, puis marque une pause.',
    wake: 'Wake Up actif · commence par « KITT ».',
    special: 'Spécial actif · conversation mains libres.'
  };

  const lower=()=>buttons.forEach(b=>{
    const pressed=active?.mode===b.dataset.mic;
    b.setAttribute('aria-pressed',String(pressed));
    if(b.dataset.mic==='special'){
      b.toggleAttribute('data-suggested',simple()&&!active);
      b.textContent=simple()&&pressed?'Couper Spécial':'Spécial';
      if(simple())b.title=pressed?'Arrêter l’écoute':'Activer l’écoute en mode Spécial';
    }
  });

  const audible = () => performance.now() < audioUntil || [...document.querySelectorAll('audio')].some(a => !a.paused && !a.ended);
  const level=panel.querySelector('#cedric-mic-vu');
  const settings=document.getElementById('cedric-audio-settings');
  const boost=settings?.querySelector('#cedric-mic-boost');
  const partial=panel.querySelector('#cedric-mic-partial');
  const squelch=settings?.querySelector('#cedric-mic-squelch'), sqMode=settings?.querySelector('#cedric-squelch-mode'), sqLabel=settings?.querySelector('#cedric-squelch-value');
  const vuFactor=()=>boost?.checked?8.5:5;
  const level01=rms=>Math.min(1,rms*vuFactor());
  const above=(rms,adaptive)=>sqMode?.checked ? level01(rms)>Math.min(100,Math.max(0,Number(squelch?.value)||0))/100 : rms>adaptive*(boost?.checked?.88:1);
  function updateSquelch(){if(squelch)squelch.disabled=!sqMode?.checked;if(sqLabel)sqLabel.textContent=sqMode?.checked?squelch.value+' %':'Adaptatif';}
  squelch?.addEventListener('input',updateSquelch);sqMode?.addEventListener('change',updateSquelch);updateSquelch();
  const specialEndpoint=endpoint+'-live';
  let outputContext=null;
  const outputNodes=new Map();
  const echoReference=new Float32Array(32768);let echoWrite=0,echoSamples=0,lastSignal=-Infinity;
  function rememberOutput(samples){for(let i=0;i<samples.length;i++){if(samples[i]!==0)lastSignal=echoSamples+i;echoReference[echoWrite]=samples[i];echoWrite=(echoWrite+1)%echoReference.length;}echoSamples+=samples.length;}
  function outputEcho(frame){
    if(!active||active.mode!=='special'||!outputSamplesReady())return false;
    const n=frame.length;if(n<512||echoSamples-lastSignal>echoReference.length)return false;
    const sr=active.rate||48000,step=Math.max(1,Math.floor(n/1024)),count=Math.floor(n/step);
    let micMean=0;for(let i=0;i<n;i+=step)micMean+=frame[i];micMean/=count;
    let micEnergy=0;for(let i=0;i<n;i+=step){const v=frame[i]-micMean;micEnergy+=v*v;}
    if(micEnergy<1e-8)return false;
    const minLag=Math.floor(sr*.07),maxLag=Math.min(Math.floor(sr*.30),echoSamples-n-1,echoReference.length-n);
    // Locate the delay to one sample, then confirm on the full frame.
    let best=-1,score=0,probeEnergy=0;
    for(let j=0;j<n;j+=32)probeEnergy+=frame[j]*frame[j];
    if(!probeEnergy)return false;
    for(let lag=minLag;lag<maxLag;lag++){
      let dot=0,power=0;
      const start=echoWrite-lag-n;
      for(let j=0;j<n;j+=32){
        const y=echoReference[(start+j)&32767];
        dot+=frame[j]*y;power+=y*y;
      }
      if(dot>0&&power>0&&dot*dot>score*power){score=dot*dot/power;best=lag;}
    }
    if(best<0)return false;
    for(let lag=best;lag<=best;lag++){
      let dot=0,refEnergy=0;
      for(let j=0;j<n;j+=step){const ix=(echoWrite-lag-n+j)&32767;const rv=echoReference[ix];dot+=(frame[j]-micMean)*rv;refEnergy+=rv*rv;}
      if(refEnergy<1e-8)continue;
      const corr=dot/Math.sqrt(micEnergy*refEnergy);
      if(corr>.995)return true;
    }
    return false;
  }
  function outputSamplesReady(){return echoSamples>2048;}
  const volume=settings?.querySelector('#cedric-voice-volume'), volumeText=settings?.querySelector('#cedric-voice-level');
  let voiceLevel=1, ducked=false;
  try {const saved=localStorage.getItem('kyronex.cedric.voice.volume');if(saved!==null&&Number.isFinite(Number(saved)))voiceLevel=Math.max(0,Math.min(1,Number(saved)));}catch{}
  function syncVoice(){
    if(volume)volume.value=String(Math.round(100*voiceLevel));
    if(volumeText)volumeText.value=Math.round(100*voiceLevel)+' %';
    for(const a of document.querySelectorAll('audio:not(#kxRemoteAudio)'))if(!outputNodes.has(a)){try{a.volume=voiceLevel;}catch{}}
    duck(ducked);
  }
  volume?.addEventListener('input',()=>{voiceLevel=Number(volume.value)/100;try{localStorage.setItem('kyronex.cedric.voice.volume',String(voiceLevel));}catch{}syncVoice();prepOutput();});
  syncVoice();

  function prepOutput(){
    try{
      const ctx=outputContext ||=new ac();
      const bind=()=>{
        if(ctx.state!=='running')return;
        for(const player of document.querySelectorAll('audio:not(#kxRemoteAudio)')){
          if(outputNodes.has(player))continue;
          try{
            const src=ctx.createMediaElementSource(player), gain=ctx.createGain();
            gain.gain.value=voiceLevel*(ducked?.2:1);player.volume=1;src.connect(gain);gain.connect(ctx.destination);
            const tap=ctx.createScriptProcessor(1024,1,1), silent=ctx.createGain();silent.gain.value=0;
            tap.onaudioprocess=e=>rememberOutput(e.inputBuffer.getChannelData(0));gain.connect(tap);tap.connect(silent);silent.connect(ctx.destination);
            outputNodes.set(player,gain);
          }catch{}
        }
      };
      if(ctx.state==='running')bind();
      else void ctx.resume().then(bind).catch(()=>{});
    }catch{}
  }
  function duck(on){
    ducked=Boolean(on);
    for(const gain of outputNodes.values()){
      const param=gain.gain;
      const now=outputContext.currentTime;
      const target=voiceLevel*(ducked?.2:1);
      try{param.cancelScheduledValues(now);param.setTargetAtTime(target,now,.032);}catch{param.value=target;}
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
    const s=t.stream, pcm=clip({frames,size,rate:t.rate,boost:boost?.checked,recognitionGain:t.recognitionGain});
    if(!s||pcm.byteLength<3200)return;
    if(pcm.byteLength>17600){
      // A sub-threshold pre-roll can exceed one network fragment; preserve it in order.
      const split=Math.ceil(frames.length/2),first=frames.slice(0,split),second=frames.slice(split);
      if(!second.length){s.failed=true;return;}
      specialChunk(t,first,first.reduce((n,f)=>n+f.length,0));
      specialChunk(t,second,second.reduce((n,f)=>n+f.length,0));return;
    }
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
        if(t.mode==='special')window.KyronexTrain?.prefix(s.utterance,r);
      }catch{if(!s.cancelled)s.failed=true;}
      finally{clearTimeout(timer);s.ctrl=null;}
    });
  }
  function activity(t,rms,playing=false) {
    if (sqMode?.checked) return above(rms,0); // strict new threshold on the 0–100 VU scale
    const floor=t.floor||.0013;
    const edge=Math.max(playing?.0055:.0016,Math.min(.055,floor*(playing?2.45:1.75)));
    const limit=edge*(t.spoken?.70:1)*(boost?.checked?.84:1);
    const loud=rms>=limit;
    if(!t.spoken && !loud) t.floor=.88*floor+.12*rms;
    if(!t.spoken && loud && rms<edge*1.14) t.floor=.991*floor+.009*rms;
    return loud;
  }
  function recordStart(t,loud,ms,rms,minMS){
    if(loud){t.loud+=ms;t.loudGap=0;t.peakSpeech=Math.max(t.peakSpeech||0,rms);}
    else {t.loudGap=(t.loudGap||0)+ms;if(t.loudGap>=120){t.loud=0;t.peakSpeech=0;}else t.loud=Math.max(0,t.loud-ms*.30);}
    return t.loud>=minMS;
  }
  function utterancePause(t){
    if(t.mode==="special"&&t.voicedFor>=1400)return 900;
    // Leave room for a breath or a short opening such as Bonjour/KITT.
    return (t.voicedFor||0)>=950 ? 1050 : 1550;
  }
  function inputGain(t){
    // Recognition-only normalization, not playback or hardware input gain.
    return Math.max(1,Math.min(4.5,.040/Math.max(.001,t.peakSpeech||0)));
  }
  function statusHint(t){
    if(!t.ctx||t.ctx.state!=='running'){say('Micro en pause. Reclique le bouton du mode pour le relancer.');return;}
    if(t.mode==='standard'||t.spoken||t.busy||t.pending||t.finishing)return;
    const now=performance.now();
    if(now-(t.startedAt||0)<2300 || now-(t.hintAt||0)<2200)return;
    t.hintAt=now;
    if(sqMode?.checked&&level01(t.vu||0)<Number(squelch?.value||0)/100){say('Micro actif · son sous le Squelch. Baisse le seuil ou repasse en adaptatif.');return;}
    if((t.vu||0)<.00025){say('Micro actif · aucun signal. Vérifie le micro sélectionné.');return;}
    say(t.mode==='wake'&&t.awakeUntil>Date.now()?'KITT détecté · dis ta question.':hints[t.mode]);
  }
  const visualSpeech = phase => document.dispatchEvent(new Event('kyronex:visual-speech-'+phase));
  function specialFeed(t,f,rms,playing){
    const ms=1000*f.length/t.rate;
    if(t.finishing&&t.mode==='special'){
      t.waitFrames||=[];t.waitSize=(t.waitSize||0)+f.length;
      if(t.waitSize>t.rate*2){t.captureOverflow=true;t.waitFrames=[];return;}
      t.waitFrames.push({f,rms,playing});return;
    }
    if((t.pending&&t.mode!=='special') || t.finishing || t.busy)return;
    const loud=activity(t,rms,playing);
    if(!t.spoken){
      t.frames.push(f); t.size+=f.length;
      while(t.size>t.rate*(t.mode==='wake'?.95:t.mode==='standard'?1:.58)&&t.frames.length>1)t.size-=t.frames.shift().length;
      if(!recordStart(t,loud,ms,rms,t.mode==='wake'?48:playing?142:88))return;
      t.spoken=true;t.stream={id:null,chain:Promise.resolve(),ctrl:null,failed:false,cancelled:false,utterance:t.mode==='special'?window.KyronexTrain?.begin():null};
      t.total=t.size;t.quiet=0;t.voicedFor=t.loud;t.recognitionGain=t.mode==='standard'?1:inputGain(t);
      t.backup=t.frames.slice();
      expiry(t,7800);
      if(t.mode==='special')duck(playing);
      visualSpeech('start');
      say(t.mode==='standard'?hints.standard:playing?'Je t’écoute pendant la réponse.':'Je t’écoute.');
      return;
    }
    t.frames.push(f); t.backup.push(f); t.size+=f.length; t.total+=f.length;
    t.quiet=loud?0:t.quiet+ms;if(loud)t.voicedFor+=ms;
    if(playing&&t.mode==='special')duck(true);
    if(t.size>=t.rate*.40){
      specialChunk(t,t.frames,t.size);
      t.frames=[];t.size=0;
    }
    if((t.mode!=='standard'&&t.quiet>=utterancePause(t)) || t.total>=t.rate*7.5)void finishSpecial(t);
  }
  async function finishSpecial(t){
    if(active!==t||t.finishing||!t.stream)return;
    if(t.mode==='auto'&&t.voicedFor<255){cancelStream(t.stream);t.stream=null;reset(t);return;}
    t.finishing=true;clearTimeout(t.timer);
    visualSpeech('end');
    const s=t.stream;
    specialChunk(t,t.frames,t.size);t.frames=[];t.size=0;
    duck(false);
    say('Je finalise la phrase.');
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
      t.backup=[];
      if(partial)partial.textContent='';
      const phrase=typeof result.text==='string'?result.text.trim():'';
      t.finalDraft=t.mode==='special'?window.KyronexTrain?.final(s.utterance,phrase):'';
      acceptFinal(t,phrase);
    }catch{
      if(active!==t)return;
      cancelStream(s);window.KyronexTrain?.cancel(s.utterance);t.stream=null;
      if(partial)partial.textContent='';
      if(t.mode!=='special'&&t.backup?.length){
        t.finishing=false;t.frames=t.backup;t.size=t.frames.reduce((n,f)=>n+f.length,0);t.backup=[];
        void transcribe(t);
      }else{
        reset(t);say('Transcription interrompue. Le micro reste actif.');
      }
    }
  }
  function unclearVoiceCalculation(phrase){
    const t=phrase.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
    return /^combien (?:font|fait) de (?:plus|moins|fois|divise par) (?:[0-9]+|zero|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)[?.! ]*$/.test(t);
  }
  function acceptFinal(t,phrase){
    if(t.mode==='wake'&&phrase){
      const wake=/^(?:(?:bonjour|salut|hey|dis)\s+)?(?:kitt|kit|keith|kyronext|kironext)(?=$|[\s\p{P}])(?:[\s\p{P}]*)/iu;
      if(wake.test(phrase)){
        phrase=phrase.replace(wake,'').trim();
        if(!phrase){t.awakeUntil=Date.now()+6000;reset(t);return;}
      }else if(Date.now()>t.awakeUntil){reset(t);say('Wake Up actif : commence par « KITT ».');return;}
      t.awakeUntil=0;
    }
    if(!phrase){
      if(t.mode==='standard')stop('Aucune phrase reconnue. Réessaie.');
      else if(t.mode==='auto'&&++t.emptyHits>=3)stop('Auto coupé après trois phrases non reconnues.');
      else{reset(t);say('Rien de reconnu. Le micro reste actif.');}
      return;
    }
    if(unclearVoiceCalculation(phrase)){
      const retry='Je n’ai pas entendu le premier nombre. Répète les deux nombres du calcul.';
      if(t.mode==='standard')stop(retry);
      else{reset(t);t.hintAt=performance.now()+2000;say(retry);}
      return;
    }
    if(window.kyronextHandleSatelliteTranscript?.(phrase)){
      if(t.mode==='standard'||t.mode==='auto')stop('Satellite privé ouvert · micro coupé.');
      else{reset(t);say('Satellite privé · ouvre la console pour continuer.');}
      return;
    }
    if(window.kyronextHandleVigilanceTranscript?.(phrase)){
      if(t.mode==='standard'||t.mode==='auto')stop('Commande Vigilance traitée · micro coupé.');
      else{reset(t);say('Commande Vigilance traitée · micro toujours actif.');}
      return;
    }
    if(t.mode==='special'){
      t.pendingList||=[];
      if(t.pendingList.length>=3){reset(t);say('Trois phrases attendent déjà ; attends la réponse.');return;}
      t.pendingList.push({question:phrase,draft:t.finalDraft||'',deadline:Date.now()+33000});
      t.finalDraft='';reset(t);releaseSpecial(t);return;
    }
    t.pending=phrase;
    t.releaseDeadline=Date.now()+33000;
    clearTimeout(t.timer);
    say('Phrase prête · génération de la réponse.');
    releaseSpecial(t);
  }
  function releaseSpecial(t){
    if(active!==t)return;
    if(t.mode==='special'){
      if(!t.pendingList?.length)return;
      if(chatBusy||send.disabled){clearTimeout(t.releaseTimer);t.releaseTimer=setTimeout(()=>releaseSpecial(t),120);return;}
      const item=t.pendingList.shift();
      if(Date.now()>item.deadline){say('La phrase en attente a expiré ; répète-la.');return;}
      if(!sendVoice(item.question,item.draft,true))say('Phrase non envoyée : tu écris déjà.');
      return;
    }
    if(!t.pending)return;
    if(chatBusy){
      if(Date.now()>t.releaseDeadline){reset(t);say('KITT est occupé. Réessaie ta phrase.');return;}
      clearTimeout(t.releaseTimer);
      t.releaseTimer=setTimeout(()=>releaseSpecial(t),120);
      return;
    }
    const question=t.pending;t.pending='';
    reset(t);
    const sent=sendVoice(question);
    if(t.mode==='standard'||t.mode==='auto')stop(sent?'Phrase envoyée · micro coupé.':'Phrase non envoyée : KITT est occupé ou tu écris déjà.');
    else if(!sent)say('Phrase non envoyée : KITT est occupé ou tu écris déjà.');
  }

  function closeHardware(t) {
    t.media?.getTracks().forEach(x => x.stop());
    if (t.proc) t.proc.onaudioprocess = null;
    [t.src, t.proc, t.gain].forEach(n => { try { n?.disconnect(); } catch {} });
    if(t.ctx){t.ctx.onstatechange=null;if(t.ctx.state!=='closed')void t.ctx.close().catch(()=>{});}
    t.src = t.proc = t.gain = t.ctx = t.media = null;
  }
  function stop(message = 'Micro coupé.') {
    const t = active;
    active = null;
    if (t) {
      visualSpeech('reset');
      clearTimeout(t.timer);
      clearTimeout(t.releaseTimer);
      clearTimeout(t.openingTimer);
      cancelStream(t.stream);window.KyronexTrain?.stop();t.pendingList=[];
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
      if(t.stream)void finishSpecial(t);
      else if (t.mode === 'standard' && t.size >= t.rate * .12) void transcribe(t);
      else if(simple()&&t.mode==='special'&&t.rate&&!document.hidden)expiry(t,30000);
      else stop('Micro coupé après inactivité.');
    }, ms);
  }
  function replayWaiting(t){
    const waiting=t.waitFrames||[];t.waitFrames=[];t.waitSize=0;
    if(t.captureOverflow){t.captureOverflow=false;say('Capture trop longue pendant la finalisation ; répète la phrase.');return;}
    for(const frame of waiting){if(active!==t)break;specialFeed(t,frame.f,frame.rms,frame.playing);}
  }
  function reset(t) {
    if (active !== t) return;
    visualSpeech('reset');
    t.frames = []; t.backup=[]; t.size = 0; t.loud = 0; t.quiet = 0; t.spoken = false; t.busy = false; t.finishing=false; t.pending='';t.peakSpeech=0;t.loudGap=0;t.voicedFor=0;t.hintAt=0;t.startedAt=performance.now();
    t.media?.getAudioTracks().forEach(x => { x.enabled = true; });
    if(t.mode==='special'&&t.waitFrames?.length)queueMicrotask(()=>replayWaiting(t));
    expiry(t, t.mode === 'special' ? 30000 : t.mode === 'standard' ? 8000 : t.mode==='auto'?Math.max(1,t.autoDeadline-Date.now()):60000);
    say(simple()&&t.mode==='special'?'À l’écoute · parle à KITT.':t.mode === 'wake' && t.awakeUntil > Date.now() ? 'KITT détecté · dis ta question.' : hints[t.mode]);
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
      if(t.recognitionGain)v*=t.recognitionGain;
      if(t.boost)v=Math.tanh(v*1.65);
      pcm.setInt16(i*2,Math.round(32767*Math.max(-1,Math.min(1,v))),true);
    }
    return pcm.buffer;
  }
  function sendVoice(msg,draft='',special=false) {
    if (!msg || chatBusy || send.disabled) return false;
    if (field.value.trim()) return false;
    if(special)window.KyronexTrain?.submit(msg,draft);
    field.value = msg.slice(0,500);
    form.requestSubmit(send);
    return true;
  }
  async function transcribe(t) {
    if (active !== t || t.busy || !t.rate) return;
    if (t.size < t.rate * .12) { if(t.mode==='standard') stop('Enregistrement trop court.'); return; }
    if(t.mode==='auto'&&Date.now()>=t.autoDeadline){stop('Auto coupé après 45 secondes.');return;}
    if(t.mode==='auto'&&(t.voicedFor||0)<255){reset(t);say('Auto actif · parle un peu plus longtemps.');return;}
    visualSpeech('end');
    const body = clip({...t,boost:boost?.checked,recognitionGain:t.mode==='standard'?1:inputGain(t)});
    t.frames = []; t.size = 0; t.busy = true; clearTimeout(t.timer);
    if (t.mode === 'standard') closeHardware(t);
    else t.media.getAudioTracks().forEach(x => { x.enabled = false; });
    const ctrl = new AbortController();
    t.controller = ctrl;
    const timeout = setTimeout(() => ctrl.abort(),10000);
    say('Transcription sur le Jetson…');
    try {
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body,signal:ctrl.signal,credentials:'omit'});
      if (active !== t || ctrl.signal.aborted) return;
      if(r.status===429&&t.mode!=='standard'){
        if(t.mode==='auto'&&++t.emptyHits>=3)stop('Auto coupé après plusieurs essais occupés.');
        else{reset(t);say('KITT est occupé · attends un instant, puis reparle sans recliquer.');}
        return;
      }
      if (!r.ok) throw Error(r.status===429?'KITT est occupé, réessaie dans quelques instants.':'Transcription momentanément indisponible.');
      const result = await r.json();
      if (active !== t || ctrl.signal.aborted) return;
      acceptFinal(t,typeof result.text==='string'?result.text.trim():'');
    } catch (e) {
      if (active === t) stop(e.name==='AbortError'?'La transcription a expiré. Réactive le micro.':e.message);
    } finally { clearTimeout(timeout); t.controller=null; }
  }
  function handle(t,e) {
    if(active!==t || t.busy || document.hidden) return;
    const f=new Float32Array(e.inputBuffer.getChannelData(0));
    if(outputEcho(f))f.fill(0);
    let power=0;for(const x of f)power+=x*x;
    const rms=Math.sqrt(power/f.length);meter(t,rms);statusHint(t);
    specialFeed(t,f,rms,audible());
  }
  async function start(mode,{automatic=false}={}){
    if(automatic&&active)return;
    if(simple()&&!automatic)autoAttempted=true;
    if (active?.mode===mode) {
      if (mode==='standard' && active.rate && !active.busy && !active.finishing) {if(active.stream)void finishSpecial(active);else void transcribe(active);}
      else stop();
      return;
    }
    if (!chatBusy&&send.disabled) { say('Attends que la liaison avec KITT soit prête.'); return; }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !ac) {
      say('Micro indisponible dans ce navigateur. Tu peux toujours écrire.');return;
    }
    stop();
    const t={mode,frames:[],size:0,floor:.0013,awakeUntil:0,rate:0,autoDeadline:Date.now()+45000,emptyHits:0};
    active=t;lower();say('Autorisation du micro…');
    try {
      if(mode==='special')prepOutput();
      const ctx=new ac();t.ctx=ctx;void ctx.resume().catch(()=>{});
      const openingTimer=setTimeout(()=>{if(active===t&&!t.rate)stop('Micro non ouvert. Autorise-le, puis reclique sur le mode.');},12000);
      t.openingTimer=openingTimer;
      const media=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:mode!=='wake',autoGainControl:true}});
      if(active!==t||document.hidden){media.getTracks().forEach(x=>x.stop());if(active===t)stop();return;}
      t.media=media;
      clearTimeout(t.openingTimer);
      if(automatic&&ctx.state!=='running'){
        // A pre-authorized microphone does not automatically unlock browser audio.
        // Never keep a live input open while waiting for a future user gesture.
        try{await Promise.race([ctx.resume(),new Promise(resolve=>setTimeout(resolve,300))]);}catch{}
        if(active===t&&ctx.state!=='running'){
          stop('Spécial prêt · appuie sur Spécial pour parler.');
          return;
        }
      }else await ctx.resume();
      if(active!==t)return;
      ctx.onstatechange=()=>{if(active===t&&t.ctx===ctx&&!t.busy&&ctx.state!=='running'&&ctx.state!=='closed')say('Micro interrompu par le navigateur. Coupe et relance le mode.');};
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
  buttons.forEach(b=>{
    // A mic gesture must not start the 8080 introduction over the start of speech.
    if(document.querySelector('#rom-voice-audio')){
      b.addEventListener('pointerdown',e=>e.stopPropagation());
      b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
    }
    b.addEventListener('click',()=>{
      prepOutput();
      if(b.dataset.mic!=='standard'){
        const intro=document.querySelector('#rom-voice-audio');if(intro&&!intro.paused)intro.pause();
      }
      void start(b.dataset.mic);
    });
  });

  const defaultUI=()=>{
    lower();
    if(simple()&&!active&&!autoAttempted)say('Spécial prêt · appuie sur Spécial pour parler.');
    void autoSpecial();
  };
  document.addEventListener('kyronex:stage',defaultUI);
  document.addEventListener('kyronex:liaison',e=>{if(e.detail?.online)void autoSpecial();});
  defaultUI();
  document.addEventListener('kyronex:chat-start',()=>{chatBusy=true;});
  document.addEventListener('kyronex:remote-local-enter',()=>{
    autoAttempted=true;
    if(active)stop('Micro coupé dans la télécommande.');
  });

  document.addEventListener('kyronex:chat-idle',()=>{
    chatBusy=false;audioUntil=performance.now()+400;
    const t=active;
    if(t?.pending||t?.pendingList?.length)releaseSpecial(t);
  });
  // The retro startup message may be scheduled after the user activates a mic mode.
  document.querySelector('#rom-voice-audio')?.addEventListener('play',e=>{if(active&&active.mode!=='standard')e.currentTarget.pause();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(active?.mode==='special'&&active.rate)autoAttempted=false;if(active)stop('Micro coupé : la page n’est plus visible.');}
    else void autoSpecial();
  });
  window.addEventListener('pagehide',()=>{if(active)stop();});
})();
