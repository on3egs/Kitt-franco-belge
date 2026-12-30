/* KYRONEXT arcade-only mechanics. No hardware commands. */
(function(root){
'use strict';
const C=Object.freeze({jumpDuration:1.15,jumpCooldown:2.8,jumpEnergy:20,jumpMinSpeed:5,spmDuration:8,spmMinSpeed:12,spmNormalMax:52,spmTurboMax:74});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function create(){return {jump:0,cooldown:0,spm:0,charge:0,deploy:0,notice:'',noticeTime:0,cleared:0,spmCollected:0}}
function message(s,t){s.notice=t;s.noticeTime=1.8}
function boost(s,speed,energy){if(s.cooldown>0||s.jump>0){message(s,'BOOST EN RECHARGE');return {ok:false,energy}}if(speed<C.jumpMinSpeed){message(s,'ACCÉLÈRE POUR SAUTER');return {ok:false,energy}}if(energy<C.jumpEnergy){message(s,'ÉNERGIE INSUFFISANTE');return {ok:false,energy}}s.jump=C.jumpDuration;s.cooldown=C.jumpCooldown;message(s,'TURBO BOOST !');return {ok:true,energy:energy-C.jumpEnergy}}
function activate(s,speed){if(s.spm>0){s.spm=0;message(s,'RETOUR AU MODE NORMAL');return false}if(!s.charge){message(s,'RAMASSE UN BONUS SPM');return false}if(speed<C.spmMinSpeed){message(s,'ACCÉLÈRE : SPM ARMÉ');return false}s.charge--;s.spm=C.spmDuration;message(s,'SUPER PURSUIT MODE !');return true}
function collect(s,speed){if(s.spm>0||s.charge>0)return false;s.charge=1;s.spmCollected++;message(s,'BONUS SPM ACQUIS');if(speed>=C.spmMinSpeed)activate(s,speed);return true}
function tick(s,dt,speed){s.jump=Math.max(0,s.jump-dt);s.cooldown=Math.max(0,s.cooldown-dt);s.noticeTime=Math.max(0,s.noticeTime-dt);if(s.spm>0){s.spm=Math.max(0,s.spm-dt);if(s.spm===0)message(s,'RETOUR AU MODE NORMAL')}const target=s.spm>0?1:0;s.deploy=clamp(s.deploy+clamp(target-s.deploy,-dt*2,dt*2),0,1)}
function altitude(s){return s.jump>0?Math.sin(Math.PI*s.jump/C.jumpDuration):0}
function barrier(s){if(altitude(s)>.32){s.cleared++;message(s,'BARRIÈRE FRANCHIE +250');return true}message(s,'BARRIÈRE : SAUTE AVEC J');return false}
function markers(route){
 let out=[],length=route.length;
 // First readable bonus near the longest available early straight segment.
 const candidates=[];for(let d=30;d<length-32;d+=4){let score=0;for(let q=-14;q<=14;q+=7)score+=Math.abs(route.curveAt(d+q));candidates.push({d,score})}
 const first=candidates.filter(v=>v.d<=90&&v.score<.018)[0]||candidates.slice(0,20).sort((a,b)=>a.score-b.score)[0];
 if(first)out.push({d:first.d,kind:'spm',lane:0});
 let second=candidates.filter(v=>v.d>length*.45&&v.d<length*.85).sort((a,b)=>a.score-b.score)[0];if(second)out.push({d:second.d,kind:'spm',lane:0});
 // Arcade lane barriers, one at a time; leave alternative lanes open.
 for(let d=Math.max(95,(first?.d||30)+57),i=0;d<length-25;d+=166,i++){
  if(out.some(v=>Math.abs(v.d-d)<26))continue;out.push({d,kind:'barrier',lane:[0,-1,1][i%3]});
 }
 return out.sort((a,b)=>a.d-b.d)
}
root.KXArcadePursuit={C,create,boost,activate,collect,tick,altitude,barrier,markers};
})(window);
