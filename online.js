// asbCinema · provider requests run only in the extension service worker.
(()=>{
const max=12*1024*1024;
const hosts={free:['https://v3-cinemeta.strem.io/*','https://opensubtitles-v3.strem.io/*'],assrt:['https://*.assrt.net/*'],subdl:['https://api.subdl.com/*','https://dl.subdl.com/*']};
function clean(s){return String(s||'').slice(0,320)}
function acceptable(s){
 return !(Number(s.vote_machine_translate)>0||[s.machine_translated,s.ai_translated,s.aiTranslated,s.machineTranslated].some(x=>x===true||x===1||x==='1'||x==='true')||
  /机器翻译|机翻|機翻|ai翻译|machine.translat|AI.translat/i.test([s.name,s.native_name,s.release_name,s.comment,s.videoname].join(' ')));
}
async function request(url,headers={},wantJSON=true){
 let r;
 try{r=await fetch(url,{headers,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(18000)})}
 catch{throw Error('连接失败。请检查网络或站点访问权限。直链须支持跨域且不能跳转，也可下载后拖入。')}
 if(!r.ok)throw Error('字幕服务返回 '+r.status+'，请检查密钥、配额或稍后再试。');
 const limit=wantJSON?3*1024*1024:max;
 if(Number(r.headers.get('content-length'))>limit)throw Error('文件过大，请用网页下载后拆分。');
 const reader=r.body.getReader(),parts=[];let n=0;
 for(;;){
  const {value,done}=await reader.read();if(done)break;
  n+=value.length;if(n>limit){await reader.cancel();throw Error('文件超过大小限制')}
  parts.push(value);
 }
 const bytes=new Uint8Array(await new Blob(parts).arrayBuffer());
 if(!wantJSON)return bytes;
 try{return JSON.parse(new TextDecoder().decode(bytes))}catch{throw Error('字幕站返回了无法识别的数据')}
}
function safeURL(provider,link){
 const u=new URL(link,provider==='subdl'?'https://dl.subdl.com':'https://assrt.net');
 if(u.protocol==='http:')u.protocol='https:';
 const ok=provider==='assrt'?/^(?:[\w-]+\.)*assrt\.net$/.test(u.hostname)&&/^\/(?:download|onthefly)\//.test(u.pathname):
   provider==='subdl'&&u.hostname==='dl.subdl.com'&&/^\/subtitle\//.test(u.pathname);
 if(!ok||u.port||u.protocol!=='https:'||u.username||u.password)throw Error('不支持此下载地址，请改用网页下载');
 return u.href;
}
async function run(m,token){
 const {provider:p,op}=m;
 if(!Object.hasOwn(hosts,p)||!token)throw Error('请在“设置密钥”中启用所选字幕站。');
 const term=clean(m.term).trim();
 if(op==='download'){
   const bytes=await request(safeURL(p,m.link),{},false);
   return {data:globalThis.asbCinemaCore.encode(bytes)};
 }
 if(op==='search'&&!term)throw Error('请填写片名');
 if(p==='subdl'&&op==='search'){
  const e=globalThis.asbCinemaCore.episode(term);
  const q=new URLSearchParams({api_key:token,film_name:(e.episode&&e.prefix.trim())||term,subs_per_page:'30',comment:'1'});
  if(m.lang&&/^[A-Za-z,-]{2,28}$/.test(m.lang))q.set('languages',m.lang);
  if(e.episode){q.set('type','tv');q.set('episode_number',e.episode);if(e.season)q.set('season_number',e.season)}
  const obj=await request('https://api.subdl.com/api/v1/subtitles?'+q);
  if(!obj.status)throw Error('SubDL 搜索失败，请检查密钥和查询条件');
  return {list:(obj.subtitles||[]).filter(x=>x.url&&acceptable(x)).map(x=>({
   name:clean(x.release_name||x.name||term),label:clean([x.language,x.author_name,x.name].filter(Boolean).join(' · ')),
   link:x.url,filename:clean(x.name||'subtitle.zip')
  }))};
 }
 if(p!=='assrt')throw Error('不支持的请求');
 if(op==='detail'&&!/^\d+$/.test(m.id))throw Error('字幕编号无效');
 const action=op==='search'?'search':'detail';
 const q=new URLSearchParams(action==='search'?{q:term,cnt:'15'}:{id:String(m.id)});
 const obj=await request('https://api.assrt.net/v1/sub/'+action+'?'+q,{Authorization:'Bearer '+token});
 if(Number(obj.status)!==0)throw Error('射手网返回状态 '+Number(obj.status)+'，请核对密钥、搜索词或配额。');
 const records=(obj.sub?.subs||[]).filter(acceptable);
 if(action==='search')return {list:records.map(x=>({name:clean(x.native_name||x.videoname),id:x.id,
   label:clean([x.lang?.desc,x.release_site,x.videoname].filter(Boolean).join(' · '))}))};
 const record=records[0];
 if(!record)throw Error('未找到可用版本，或该记录被标记为机翻。');
 const files=(record.filelist||[]).filter(x=>x.url&&/\.(srt|vtt|ass|ssa)$/i.test(x.f)&&acceptable({name:x.f}));
 if(!files.length&&record.url){
  const f=decodeURIComponent(new URL(record.url).pathname.split('/').pop());
  if(/\.(srt|vtt|ass|ssa|zip)$/i.test(f))files.push({url:record.url,f});
 }
 return {list:files.map(x=>({name:clean(x.f),filename:clean(x.f),label:clean(x.s),link:x.url}))};
}
// Key-free public Stremio metadata and OpenSubtitles v3. No account cookies.
function publicURL(input,fromCatalog){
 let u;
 try{u=new URL(input)}catch{throw Error('请粘贴完整的 HTTPS 字幕文件地址。')}
 const h=u.hostname.replace(/\.$/,'');
 if(!/^https:$/.test(u.protocol)||u.port||u.username||u.password||
 !h.includes('.')||/^\d+(?:\.\d+){3}$|[:\[\]]|\.(?:local|localhost|lan|internal|test|home|arpa)$/.test(h))
  throw Error('仅支持公开 HTTPS 直链。');
 if(fromCatalog&&!/(^|\.)(strem\.io|stremio\.com|opensubtitles\.org|opensubtitles\.com|opensubtitles\.co|opensubtitles\.com\.br)$/.test(h))
  throw Error('字幕链接来自其他站点，无法自动载入。');
 return u;
}
async function keyfree(m){
 const core=globalThis.asbCinemaCore;
 if(m.provider==='link'||m.op==='download'){
  const u=publicURL(m.link,m.provider!=='link');
  const bytes=await request(u.href,{},false);
  if(/^\s*(?:<!doctype html|<html)/i.test(new TextDecoder().decode(bytes.subarray(0,120))))throw Error('收到的是网页。请使用能直接下载字幕的地址。');
  return {data:core.encode(bytes)};
 }
 const term=clean(m.term).trim(),e=core.episode(term),type=e.episode?'series':'movie';
 const id=m.imdb||term.match(/^tt\d{5,12}\b/i)?.[0]?.toLowerCase();
 if(!id){
  const name=(e.episode?e.prefix:term).trim();
  if(!name)throw Error('请输入英文片名或 IMDb 编号。剧集示例：Bosch Legacy S01E02');
  const d=await request('https://v3-cinemeta.strem.io/catalog/'+type+'/top/search='+encodeURIComponent(name)+'.json');
  return {list:(d.metas||[]).filter(x=>/^tt\d{5,12}$/.test(x.imdb_id||x.id)).slice(0,12).map(x=>({
   name:clean(x.name),imdb:x.imdb_id||x.id,term,label:[x.releaseInfo||x.year,core.tag(e),x.imdb_id||x.id].filter(Boolean).join(' · ')
  }))};
 }
 if(!/^tt\d{5,12}$/.test(id))throw Error('无效 IMDb 编号');
 const path=id+(e.episode?':'+(e.season||1)+':'+e.episode:'');
 const data=await request('https://opensubtitles-v3.strem.io/subtitles/'+type+'/'+path+'.json');
 const zh=x=>/^(zh|chi|zho|chs|cht|cmn|yue|zht|zhs|zhe|ze|zt)([-_ ]|$)|chinese|中文|简体|繁体/i.test(x);
 const rows=(data.subtitles||[]).filter(x=>x.url&&acceptable(x)&&acceptable({name:x.title}));
 const list=rows.map(x=>({link:x.url,label:clean([x.lang,x.id].filter(Boolean).join(' · ')),
   name:clean(x.title||x.name||x.lang||'字幕'),filename:clean(id+' '+core.tag(e)+' '+(x.lang||'sub')+'.srt'),chinese:zh(x.lang+' '+(x.title||''))}));
 return {list:list.filter(x=>m.lang==='all'||x.chinese).sort((a,b)=>Number(b.chinese)-Number(a.chinese)).slice(0,80)};
}
globalThis.CinemaOnline={run,hosts,safeURL,keyfree};
})();
