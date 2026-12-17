// asbCinema 0.4 | AGPL-3.0-or-later
(()=>{
const pad=n=>String(n).padStart(2,'0');
const tag=({season,episode})=>(season?'S'+pad(season):'')+(episode?'E'+pad(episode):'');
function episode(s){
 const str=String(s||'').normalize('NFKC').replace(/第([一二三四五六七八九十百零〇两]+)([季集话話])/g,(_,digits,unit)=>{
  let count=0,n=0;
  for(const x of digits){
   if(x==='十'||x==='百'){count+=(n||1)*(x==='百'?100:10);n=0}
   else n=x==='两'?2:Math.max(0,'零一二三四五六七八九'.indexOf(x));
  }
  return '第'+(count+n)+unit;
 });
 const full=/(?:^|[^a-z])s(?:eason)?[ ._-]*(\d{1,2})[ ._:\-–]*e(?:p(?:isode)?)?[ ._-]*(\d{1,3})(?!\d)|(?:^|\D)(\d{1,2})x(\d{1,3})(?!\d)|第\s*(\d{1,2})\s*季[ ._-]*(?:第\s*)?(\d{1,3})\s*[集话話]/i.exec(str);
 if(full)return {season:+(full[1]||full[3]||full[5]),episode:+(full[2]||full[4]||full[6]),prefix:str.slice(0,full.index)};
 const e=/(?:^|[^a-z])(?:e(?:p(?:isode)?)?[ ._-]*|第\s*)(\d{1,3})(?:\s*[集话話])?(?!\d)/i.exec(str)||/(?:^|[\/\[【])(\d{1,3})(?=[\]】]|(?:\.[a-z]{2,5})*$)/i.exec(str);
 const season=/\bS(?:eason)?[ ._-]*(\d{1,2})\b/i.exec(str)||/第\s*(\d{1,2})\s*季/.exec(str);
 return {season:season?+season[1]:0,episode:e?+e[1]:0,prefix:str.slice(0,e?.index??season?.index??str.length)};
}
function identify(doc,loc){
 const path=loc.pathname||'',host=(loc.hostname||'').toLowerCase();
 const clean=s=>String(s||'').replace(/^\s*(?:Watch\s+|Prime Video\s*[:：|–-]\s*)/i,'').replace(/\s*[|\-–]\s*(?:Prime Video|YouTube|Netflix|Disney\+)\s*$/i,'').trim();
 const title=clean(doc.title);
 const get=sel=>clean(doc.querySelector(sel)?.textContent);
 const prime=/amazon\.|primevideo\./i.test(host);
 const container=prime?'#dv-web-player ':'';
 const header=prime?get(container+'.atvwebplayersdk-title-text'):get('.watch-video--evidence h4');
 const info=prime?get(container+'.atvwebplayersdk-episode-info'):get('.watch-video--evidence');
 const infoId=episode(info),titleId=episode(title);
 const label=header||title;
 const {prefix}=episode(label);
 const season=infoId.season||episode(header).season||titleId.season;
 const ep=infoId.episode||episode(header).episode||titleId.episode;
 const name=clean(prefix).replace(/[\s._:\-–|]+$/,'').trim()||label;
 const groupName=name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'').slice(0,120);
 const yt=/(^|\.)youtube\.com$/.test(host);
 const id=yt?(new URLSearchParams(loc.search||'').get('v')||path.match(/^\/(?:shorts|live)\/([\w-]+)/)?.[1]):null;
 const serial=!!(groupName&&ep);
 let base=serial?'show/'+groupName:id?'yt/'+id:'page/'+path.replace(/\/$/,'').slice(0,250);
 if(!serial&&!prime&&!id&&name)base+='/'+groupName;
 const group=host&&/^https?:$/.test(loc.protocol)&&(serial||id||(!yt&&path.length>1))?host+'|'+base:'';
 const result={group,name,season,episode:ep};
 result.tag=tag(result);result.key=group+'|'+result.tag;
 result.route=host+'|'+(id||path);
 return result;
}
function match(files,meta){
 if(!meta.episode)return -1;
 const ranks=files.map(item=>{
  const e=episode(item.name);
  if(e.episode!==meta.episode||(e.season&&meta.season&&e.season!==meta.season))return 0;
  return e.season&&e.season===meta.season?2:1;
 });
 const best=Math.max(0,...ranks);
 return best&&ranks.indexOf(best)===ranks.lastIndexOf(best)?ranks.indexOf(best):-1;
}
class SubtitlePause {
 constructor(){this.clear()}
 clear(){this.mark=null;this.delay=0;this.pending=null}
 get paused(){return this.mark!==null}
 time(t){return (this.paused?this.mark:t)-this.delay}
 freeze(t){if(!this.paused){this.pending=null;this.mark=t}}
 resume(t,correction=0,wall=0,watch=false){
  if(!this.paused)return 0;
  const elapsed=Math.max(0,t-this.mark);
  this.delay+=elapsed;this.mark=null;
  this.pending=watch&&elapsed?{correction,elapsed,until:wall+5000}:null;
  return elapsed;
 }
 check(correction,wall){
  const p=this.pending;if(!p)return;
  if(wall>p.until){this.pending=null;return}
  // A late content-clock correction can account for the same break.
  const drop=p.correction-correction;
  if(drop>0){this.delay-=Math.min(p.elapsed,drop);this.pending=null}
 }
}
function encode(bytes){
 let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(s);
}
function decode(data){return Uint8Array.from(atob(data),c=>c.charCodeAt(0))}
async function pack(bytes){
 return encode(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()));
}
async function unpack(data){
 const stream=new Blob([decode(data)]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}
globalThis.asbCinemaCore={episode,identify,match,tag,SubtitlePause,encode,decode,pack,unpack};
})();
