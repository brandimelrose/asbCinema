import test from 'node:test';
import assert from 'node:assert/strict';
import '../cinema.js';
import '../vault.js';
import '../online.js';
const C=globalThis.asbCinemaCore,api=globalThis.CinemaOnline;
test('识别多种季集名称，排除年份、分辨率和其他季',()=>{
 for(const name of ['Bosch.S02E03.chs.srt','S2 E3','第2季 第3集','Show 2x03'])assert.equal(C.tag(C.episode(name)),'S02E03');
 for(const name of ['第03集','EP03','03.chs.srt','[03].ass'])assert.equal(C.tag(C.episode(name)),'E03');
 assert.equal(C.episode('film.2025.1080p.ass').episode,0);
 const meta={season:1,episode:2},list=['B.S02E02','B.S01E01','B.S01E02'].map(name=>({name}));
 assert.equal(C.match(list,meta),2);
 assert.equal(C.match([...list,list[2]],meta),-1);assert.equal(C.match(list.slice(0,2),meta),-1);
});
test('Prime Video 正片标题与集数，不将页面查询参数写入记录',()=>{
 const loc={hostname:'www.amazon.com',pathname:'/gp/video/detail/id',search:'?token=example',protocol:'https:'};
 const d={title:'Watch Bosch: Legacy Season 1 | Prime Video',querySelector:s=>({textContent:s.endsWith('-info')?'S1 E2 The Wrong Side of Goodbye':'Bosch: Legacy'})};
 const a=C.identify(d,loc);assert.equal(a.tag,'S01E02');assert.equal(a.name,'Bosch: Legacy');assert.ok(!a.key.includes('token'));
 const y=C.identify({...d,querySelector:()=>null},{...loc,hostname:'www.youtube.com',pathname:'/watch',search:'?v=vid&t=56'});
 assert.match(y.group,/yt\/vid/);
});
test('暂停仅按正片的实际时间差补偿，多次暂停独立累计',()=>{
 const h=new C.SubtitlePause();h.freeze(5000);assert.equal(h.time(45000),5000);
 assert.equal(h.resume(45000),40000);assert.equal(h.time(46000),6000);
 h.freeze(47000);assert.equal(h.resume(47000),0);assert.equal(h.time(47000),7000);
 h.freeze(50000);h.resume(51000);assert.equal(h.delay,41000);h.clear();assert.equal(h.time(51000),51000);
});
test('恢复后进度条迟到时避免双重补偿',()=>{
 const h=new C.SubtitlePause();h.freeze(3000);h.resume(33000,0,90000,true);
 h.check(-30000,91000);assert.equal(h.delay,0);assert.equal(h.time(4000),4000);
});
test('整季压缩缓存，独立偏移、清除和关闭记忆',async()=>{
 const storage={o:{},async get(k){return structuredClone(Object.fromEntries([k].flat().map(x=>[x,this.o[x]])))},async set(x){Object.assign(this.o,structuredClone(x))},async remove(keys){for(const k of [keys].flat())delete this.o[k]}};
 const v=new CinemaVault(storage);
 const data=await C.pack(new TextEncoder().encode('本集测试。'));
 const items=['S01E01','S01E02'].map((tag,i)=>({tag,token:'id'+i,name:tag+'.srt',data}));
 const act=(op,arg={})=>v.perform({op,group:'show',tag:'S01E01',...arg});
 await act('store',{items});await act('offset',{token:'id0',offset:500});
 const saved=await act('restore');assert.equal(saved.offset,500);assert.equal(new TextDecoder().decode(await C.unpack(saved.data)),'本集测试。');
 assert.equal((await act('restore',{tag:'S01E02'})).offset,0);assert.deepEqual(await act('restore',{group:'other'}),{});
 await act('offset',{token:'wrong',offset:900});assert.equal((await act('restore')).offset,500);
 storage.o.remember=false;assert.equal((await act('restore')).disabled,true);
 await act('wipe');assert.equal((await act('status')).count,0);
});
test('免密钥查询片名、分集与中文过滤，点击后读取文件',async t=>{
 const urls=[];
 t.mock.method(globalThis,'fetch',async(url,init)=>{
   urls.push(String(url));assert.equal(init.credentials,'omit');assert.ok(!init.headers.Authorization);
   if(url.includes('/catalog/'))return Response.json({metas:[{id:'tt1234567',name:'A Show'}]});
   if(url.includes('/subtitles/'))return Response.json({subtitles:[
    {lang:'chi',id:'23',url:'https://dl.opensubtitles.org/en/download/sub/23'},
    {lang:'eng',id:'22',url:'https://dl.opensubtitles.org/en/download/sub/22'},
    {lang:'zho',id:'24',url:'https://dl.opensubtitles.org/en/download/sub/24',title:'机翻'}]});
   return new Response('测试字幕');
 });
 const r=await api.keyfree({provider:'free',term:'A Show S02E05'});
 const res=await api.keyfree(r.list[0]);assert.equal(res.list.length,1);assert.match(urls[1],/series\/tt1234567:2:5\.json/);
 const raw=await api.keyfree({op:'download',provider:'free',link:res.list[0].link});
 assert.equal(new TextDecoder().decode(C.decode(raw.data)),'测试字幕');
 const direct=await api.keyfree({provider:'link',link:'https://example.org/a.srt'});assert.equal(direct.data,raw.data);
});
test('直链地址检查，避免意外下载本机文件和非来源网址',async()=>{
 for(const link of ['file:///docs','https://localhost/sub','https://127.0.0.1/a','javascript:alert(1)','http://example.org/file','https://u:p@example.org/'])await assert.rejects(api.keyfree({provider:'link',link}));
 assert.throws(()=>api.safeURL('assrt','https://evil.com/download/test'));
 assert.equal(api.safeURL('assrt','http://file0.assrt.net/onthefly/12/test.srt'),'https://file0.assrt.net/onthefly/12/test.srt');
 assert.equal(api.safeURL('subdl','/subtitle/12.zip'),'https://dl.subdl.com/subtitle/12.zip');
});
test('射手网筛选、文件列表、文件读取不转发密钥',async t=>{
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  if(url.includes('api.assrt.net')){
   assert.equal(init.headers.Authorization,'Bearer sample');
   if(url.includes('/search?'))return Response.json({status:0,sub:{subs:[{id:1,native_name:'剧'},{id:2,vote_machine_translate:1}]}});
   return Response.json({status:0,sub:{subs:[{filelist:[{f:'S01E01.srt',url:'https://file0.assrt.net/onthefly/12/a.srt'}]}]}});
  }
  assert.ok(!init.headers.Authorization);return new Response('hello');
 });
 const req=arg=>api.run({provider:'assrt',...arg},'sample');
 const results=await req({op:'search',term:'Show'});assert.equal(results.list.length,1);
 const detail=await req({op:'detail',id:1});
 assert.ok((await req({op:'download',link:detail.list[0].link})).data);
});
test('SubDL 查询携带季集，下载走单独地址',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
  assert.equal(new URL(url).searchParams.get('season_number'),'1');assert.equal(new URL(url).searchParams.get('episode_number'),'3');
  return Response.json({status:true,subtitles:[{name:'one.zip',url:'/subtitle/1.zip'}]});
 });
 const r=await api.run({op:'search',term:'Show S01E03',provider:'subdl'},'demo');
 assert.equal(r.list[0].filename,'one.zip');
});
test('中文季集和中文数字',()=>{
 assert.equal(C.tag(C.episode('第三季/03.chs.srt')),'S03E03');
 assert.equal(C.tag(C.episode('第二季第十一集.srt')),'S02E11');
 assert.equal(C.tag(C.episode('第十二集.ass')),'E12');
});
