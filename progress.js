// asbCinema 0.3.0 | AGPL-3.0-or-later
// Timestamp-only synchronization. Does not inspect audio, identify ads or rewrite cues.
(()=>{
const stamp=s=>{
 const match=String(s??'').trim().match(/^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?(?:[.,](\d{1,3}))?(?:\s*(?:$|\/|of\b|共))/i);
 if(!match)return null;
 const [_,a,b,c,frac]=match;
 return {ms: (c===undefined?+a*60 + +b : +a*3600 + +b*60 + +c)*1000 + +(frac||'0').padEnd(3,'0'),fine:!!frac};
};
const num=s=>s==null||s.trim()===''?NaN:Number(s);
const primeRoot=v=>v.closest('#dv-web-player');
function sample(v){
 const prime=primeRoot(v);
 const youtube=v.closest('.html5-video-player, #movie_player');
 const box=prime||youtube||v.closest('[data-player], .video-js, .plyr')||v.parentElement;
 if(!box||(!prime&&!youtube&&box.querySelectorAll('video').length!==1))return null;
 const selector=prime?'input[type="range"], [role="slider"]':youtube?'.ytp-progress-bar':'input[type="range"],[role="slider"]';
 for(const bar of box.querySelectorAll(selector)){
  const attr=k=>bar.getAttribute(k);
  const label=(attr('aria-label')||'')+' '+(attr('title')||'');
  if(/volume|sound|音量|mute|静音|speed/i.test(label))continue;
  const isSeek=/seek|timeline|播放进度|进度|跳转|定位|快进|进度条|時間軸|進度|搜尋|搜寻|探す|シーク/i.test(label);
  if(!youtube&&!isSeek&&!(prime&&attr('step')==='any'&&attr('aria-valuetext')))continue;
  const elapsed=stamp(attr('aria-valuetext'));
  if(elapsed)return elapsed;
  const value=num(attr('aria-valuenow')??attr('value')),max=num(attr('aria-valuemax')??attr('max'));
  // Never treat a range expressed in percentages as seconds.
  if(!prime&&max>0&&max!==100&&Number.isFinite(v.duration)&&Math.abs(max-v.duration)<1.5&&value>=0&&value<=max)
    return {ms:Math.round(value*1000),fine:!Number.isInteger(value)};
 }
 if(youtube)return stamp(box.querySelector('.ytp-time-current')?.textContent);
 return null;
}
function rank(v) {
 const r=v.getBoundingClientRect();
 let visible=r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;
 if(visible&&typeof getComputedStyle==='function'){
   for(let n=v;n&&n!==document.documentElement;n=n.parentElement){
     const s=getComputedStyle(n);
     if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0'){visible=false;break}
   }
 }
 const primary=!!primeRoot(v)||!!v.closest('#movie_player');
 return (visible?100:0)+(primary?40:0)+(!v.paused&&!v.ended?20:0)+Math.min(9,r.width*r.height/1000000);
}
class PlaybackClock{
 constructor(){this.enabled=true;this.reset()}
 reset(){
  this.correction=0;this.mode='media';this.next=0;this.previous=null;this.pending=null;
  this.stale=false;this.src=null;this.blockedUntil=0;
 }
 toggle(){this.enabled=!this.enabled;this.reset()}
 toMedia(ms){return Math.max(0,ms-this.correction)}
 afterSeek(wall){this.blockedUntil=wall+550;this.pending=null;this.next=0}
 read(v,wall){
  if(!v)return 0;
  if(this.src!==v.currentSrc){this.reset();this.src=v.currentSrc}
  const raw=Math.round((v.currentTime||0)*1000);
  if(this.enabled&&wall>=this.next){
   this.next=wall+180;
   const value=sample(v);
   this.observe(raw,value,wall,v.paused,v.seeking);
  }
  return Math.max(0,raw+this.correction);
 }
 observe(raw,value,wall,paused,seeking){
  const prev=this.previous;
  if(seeking||wall<this.blockedUntil||!value){
    this.mode=this.correction?'held':'media';this.pending=null;return;
  }
  const ms=value.ms;
  const changed=!prev||prev.ms!==ms;
  this.previous={raw,ms,when:changed?wall:prev.when};
  // Ignore a stale slider after a seek or when the player has stopped updating its controls.
  if(!changed&&(Math.abs(raw-prev.raw)>2500||(!paused&&wall-prev.when>2200)||this.stale)){
    this.stale=true;this.pending=null;this.mode=this.correction?'held':'media';return;
  }
  this.stale=false;
  // A whole-second readout has no sub-second phase. Retain the media clock's fractions.
  const err=ms-(raw+this.correction);
  const tolerance=value.fine?120:1180;
  if(Math.abs(err)<=tolerance){this.mode='bar';this.pending=null;return}
  const delta=value.fine?ms-raw:ms-Math.floor(raw/1000)*1000;
  // On a moving player require a second, advancing time reading to reject transient
  // positions. A paused frame can be aligned immediately on first opening.
  if(!paused || prev){
    if(!this.pending||Math.abs(this.pending.delta-delta)>tolerance){
      this.pending={delta,ms,raw,wall};this.mode='checking';return;
    }
    if(!paused&&ms===this.pending.ms){this.mode='checking';return}
    if(paused&&wall-this.pending.wall<160)return;
  }
  this.correction=delta;this.mode='bar';this.pending=null;
 }
}
globalThis.asbProgress={PlaybackClock,rank,sample,stamp,primeRoot};
})();
