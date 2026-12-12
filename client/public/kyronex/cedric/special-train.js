/* Special-only speculative text. Never publishes a draft or executes an action. */
(() => {
  'use strict';
  const endpoint = 'https://cedric-chat.kitt-franco-belge.be/special/';
  const pending = new Map();
  let serial = 0;
  const trace = (phase, detail={}) => document.dispatchEvent(new CustomEvent('kyronex:train', {detail:{phase,...detail}}));
  const canonical = value => (value.replace(/\s+(?:s['’]il (?:te|vous) pla[iî]t)[.!? ]*$/i,'').toLocaleLowerCase('fr').match(/[\p{L}\p{N}_]+(?:['’-][\p{L}\p{N}_]+)*/gu)||[]).join(' ');
  const history = () => window.KyronexTrainContext?.history().map(x=>({...x})) || [];
  async function post(action, data, signal) {
    const response = await fetch(endpoint+action, {method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data),signal,credentials:'omit'});
    if(!response.ok)throw Error('prepare-'+response.status);
    return response.json();
  }
  function cancelDraft(token) {
    if(token)void post('cancel',{message:'annuler',draft:token},AbortSignal.timeout(2500)).catch(()=>{});
  }
  function discard(record) {
    if(!record)return;
    clearTimeout(record.timer);
    record.cancelled=true;
    // Let a pending prepare reply provide its token, then immediately cancel it.
    // Aborting only the fetch could leave a server draft using the GPU.
    cancelDraft(record.token);
    trace('draft-discarded',{utterance:record.id});
  }
  async function prepare(record, text) {
    if(record.cancelled || record.inflight || record.token || pending.get(record.id)!==record)return;
    if((record.attempts||0)>=2)return;
    record.attempts=(record.attempts||0)+1;
    record.inflight=true;
    const snapshot=history();
    trace('prepare-request',{utterance:record.id});
    try {
      const data=await post('prepare',{message:text,history:snapshot,special:true},AbortSignal.timeout(4000));
      if(record.cancelled || pending.get(record.id)!==record){
        if(data.draft)void post('cancel',{message:'annuler',draft:data.draft},AbortSignal.timeout(2500)).catch(()=>{});
        return;
      }
      record.token=data.draft;record.prepared=text;record.history=JSON.stringify(snapshot);
      trace('prepare-accepted',{utterance:record.id,state:data.state,engine:data.engine});
    }catch{trace('prepare-unavailable',{utterance:record.id});}
    finally{record.inflight=false;}
  }
  async function refresh(record){
    if(record.cancelled||record.inflight||!record.token||(record.attempts||0)>=2||pending.get(record.id)!==record)return;
    const token=record.token;record.token='';record.inflight=true;
    try{await post('cancel',{message:'annuler',draft:token},AbortSignal.timeout(2500));}catch{}
    record.inflight=false;
    trace('draft-discarded',{utterance:record.id});
    if(!record.cancelled)await prepare(record,record.stable);
  }
  window.KyronexTrain = {
    cancelDraft,
    begin(){const id=++serial;pending.set(id,{id,stable:'',token:'',cancelled:false});trace('speech-start',{utterance:id});return id;},
    prefix(id, payload){
      const record=pending.get(id);if(!record)return;
      const stable=typeof payload.stable==='string'?payload.stable:'';
      const uncertain=typeof payload.provisional==='string'?payload.provisional:payload.partial||'';
      const display=document.getElementById('cedric-mic-partial');
      if(display){
        const fixed=document.createElement('span'), provisional=document.createElement('span');
        fixed.dataset.stable='';fixed.textContent=stable;
        provisional.dataset.provisional='';provisional.textContent=(stable&&uncertain?' ':'')+uncertain;
        provisional.style.opacity='.65';
        display.replaceChildren(fixed,provisional);
      }
      if(stable!==record.stable){
        trace('stable-prefix',{utterance:id,text:stable,provisional:uncertain,revision:payload.revision});
        const compatible=!record.stable || stable===record.stable || stable.startsWith(record.stable+' ');
        if(!compatible && record.token){discard(record);const fresh={id,stable:'',token:'',cancelled:false};pending.set(id,fresh);return this.prefix(id,payload);}
        record.stable=stable;
        clearTimeout(record.timer);
        if(record.token&&canonical(stable)!==canonical(record.prepared)&&(record.attempts||0)<2){
          record.timer=setTimeout(()=>refresh(record),450);
        }
        // A meaningful multiword request only. No UI/relay/navigation handler is called here.
        const words=stable.split(/\s+/).length;
        const calculation=words>=4 && /^calcule\b/i.test(stable);
        if((words>=5||calculation) && !/\b(?:de|du|des|le|la|les|un|une|et|ou|en|dans|pour|avec|sans|plus|moins|fois|pardon|non|est|sont|que|qui|te|vous|préparer|preparer)$/i.test(stable) && /^(?:en (?:une|deux|trois|quatre|cinq) phrases? )?(?:qui|quel|quelle|quels|quelles|comment|pourquoi|combien|calcule|explique|raconte|donne|dis|peux|pourrais|je voudrais|j'aimerais)\b/i.test(stable)){
          if(!record.token)record.timer=setTimeout(()=>prepare(record,stable),220);
        }
      }
    },
    final(id, text){
      const record=pending.get(id);pending.delete(id);
      if(!record)return '';
      clearTimeout(record.timer);
      const reuse=record.token && canonical(record.prepared)===canonical(text) && record.history===JSON.stringify(history());
      if(!reuse)discard(record);
      trace('transcription-final',{utterance:id,text,reuse:Boolean(reuse)});
      return reuse?record.token:'';
    },
    cancel(id){const record=pending.get(id);pending.delete(id);discard(record);},
    stop(){for(const record of pending.values())discard(record);pending.clear();},
    submit(question, draft){
      const form=document.querySelector('form');
      form.dataset.specialTrain='1';form.dataset.specialDraft=draft||'';
      trace('confirmed-submit',{text:question});
    }
  };
  window.addEventListener('pagehide',()=>window.KyronexTrain.stop());
})();
