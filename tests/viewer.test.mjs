// node --test tests/viewer.test.mjs after installing linkedom, or set LINKEDOM to its worker.mjs.
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const {parseHTML}=await import(process.env.LINKEDOM||'linkedom');
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
function scene({prime=false,chrome}={}){
 const {window,document}=parseHTML('<html><body><video></video></body></html>');
 const video=document.querySelector('video');
 let root,tick,focus,slider,wall=10000;
 // Simulated DOM library has no writable value setter on selects.
 if(!Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value')?.set){
 const desc=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value');
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{...desc,set(val){for(const opt of this.children)opt.selected=opt.value===val}});
 }
 if(prime){
   const container=document.createElement('div');container.id='dv-web-player';
   container.innerHTML='<input type="range" aria-label="Volume" value="52" min="0" max="100"><input type="range" aria-label="Seek" aria-valuetext="00:21" value="0.661370669959864" min="0" max="100" step="any">';
   slider=container.lastElementChild;container.append(video);document.body.append(container);
 }
 const proto=window.Element.prototype, attach=proto.attachShadow;
 proto.attachShadow=function(opts){root=attach.call(this,opts);return root};
 proto.scrollIntoView=function(){this.scrolled=true};
 proto.focus=function(){focus=this};
 Object.assign(video,{currentTime:prime?81.375:10,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true},paused:true,getBoundingClientRect:()=>({left:10,top:20,width:800,height:480,right:810,bottom:500})});
 const ctx=vm.createContext({document,window,chrome,CompressionStream,DecompressionStream,Response,File,crypto,btoa,atob,URLSearchParams,Date:{now:()=>wall},location:{protocol:"https:",hostname:prime?"www.amazon.com":"sample.org",pathname:"/gp/video/detail/sample"},innerWidth:1280,innerHeight:800,console,TextDecoder,Uint8Array,Blob,URL,DecompressionStream,setInterval:f=>tick=f,setTimeout,clearTimeout});
 function run(){for(const f of ['timing','formats','progress','cinema','viewer'])vm.runInContext(read(''+f+'.js'),ctx)}
 run();proto.attachShadow=attach;
 Object.defineProperty(root,'activeElement',{get:()=>focus});
 const $=id=>root.getElementById(id);
 const load=async(text=read('demo/preview.srt'))=>{
  const bytes=new TextEncoder().encode(text);
  const files=[{name:'demo.srt',size:bytes.length,arrayBuffer:async()=>bytes.buffer}];
  $('file').files=files;$('file').onchange();await new Promise(resolve=>setImmediate(resolve));
 };
 const row=i=>$('rows').children[i];
 return {window,document,root,$,video,load,tick,row,run,slider,advance:(n=250)=>{wall+=n;tick()}};
}
test('加载、搜索、点对齐不跳转、二次对齐、撤销、归零',async()=>{
 const {$,video,load,row}=scene();await load();assert.equal($('rows').children.length,6);
 $('query').value='码头';$('query').oninput();
 assert.equal($('count').textContent,'1/2');$('next').click();
 assert.ok(row(4).classList.contains('chosen'));assert.equal(video.currentTime,10);
 row(4).querySelector('.sync').click();
 assert.equal(video.currentTime,10);assert.equal($('diff').value,'-7.000');
 assert.match($('cap').textContent,/码头/);
 video.currentTime=45;row(3).querySelector('.sync').click();
 assert.equal($('diff').value,'32.000');
 $('undo').click();assert.equal($('diff').value,'-7.000');
 $('reset').click();assert.equal($('diff').value,'0.000');
});
test('点正文只选中，点击时间跳转，微调 100 毫秒，显示开关',async()=>{
 const {$,video,load,row}=scene();await load();
 row(1).querySelector('.words').click();assert.equal(video.currentTime,10);
 row(1).querySelector('.sync').click();assert.equal($('diff').value,'5.000');
 row(3).querySelector('span').click();assert.equal(video.currentTime,18);
 $('steps').children[3].click();assert.equal($('diff').value,'5.100');
 $('eye').click();assert.ok($('cap').hidden);
});
test('多次打开不重复挂载，模拟全屏切换和视频替换',async()=>{
 const {document,$,run,tick,video,window,load}=scene();await load();
 run();assert.equal($('panel').hidden,true);run();assert.equal($('panel').hidden,false);
 document.fullscreenElement=document.body;document.dispatchEvent(new window.Event('fullscreenchange'));
 video.remove();for(let i=0;i<14;i++)tick();assert.equal($('clock').textContent,'等待网页视频');
 document.body.append(video);for(let i=0;i<14;i++)tick();assert.equal($('clock').textContent,'00:00:10.000');
});
test('换字幕重置偏移，损坏文件保留上一份，文本不执行 HTML',async()=>{
 const {$,row,load}=scene();await load();row(0).querySelector('.sync').click();
 await load('00:01.000 --> 00:09.000\n<img src=x onerror=alert(1)>');
 assert.equal($('diff').value,'0.000');assert.equal($('rows').querySelector('img'),null);
 await load('坏文件');assert.match($('hint').textContent,/失败/);assert.equal($('rows').children.length,1);
});
test('面板展开三千行、手动浏览暂停跟随',async()=>{
 const {$,row,load,video,tick}=scene();
 await load(Array.from({length:3000},(_,i)=>'00:01.000 --> 00:02.000\n对白'+i).join('\n\n'));
 assert.equal($('rows').children.length,3000);
 row(1909).querySelector('.words').click();video.currentTime=11;tick();
 assert.ok(row(1909).classList.contains('chosen'));
});
test('Prime 的 Seek 读 00:21，忽略百分比和 Volume，字幕命中第六句',async()=>{
 const {$,video,load,row}=scene({prime:true});await load();
 assert.equal($('clock').textContent,'00:00:21.375');
 assert.equal(video.currentTime,81.375);assert.match($('source').textContent,/正片进度.*60/);
 assert.ok(row(5).classList.contains('live'));assert.equal($('cap').textContent,'好，明天见。');
 $('auto').click();assert.equal($('clock').textContent,'00:01:21.375');assert.equal($('cap').textContent,'');
 $('auto').click();assert.equal($('clock').textContent,'00:00:21.375');
});
test('自动校准时手动偏移、撤销及时间跳转共用同一时钟',async()=>{
 const {$,video,load,row}=scene({prime:true});await load();
 row(2).querySelector('.sync').click();
 assert.equal($('diff').value,'12.375');assert.equal(video.currentTime,81.375);
 $('auto').click();assert.equal($('diff').value,'12.375');$('auto').click();
 $('undo').click();assert.equal($('diff').value,'0.000');
 row(1).querySelector('.time').click();assert.equal(video.currentTime,65);
 assert.equal($('clock').textContent,'00:00:05.000');
});
test('控件消失后保持校准，更新后重新对齐，不跨片源沿用',async()=>{
 const {$,slider,video,load,advance}=scene({prime:true});await load();
 slider.removeAttribute('aria-valuetext');video.currentTime=82.375;advance();
 assert.equal($('clock').textContent,'00:00:22.375');assert.match($('source').textContent,/沿用/);
 slider.setAttribute('aria-valuetext','00:00:07');advance();advance();
 assert.equal($('clock').textContent,'00:00:07.375');
 slider.remove();video.currentSrc='new';advance();
 assert.equal($('clock').textContent,'00:01:22.375');
});
test('页面有多个视频时优先识别正片，也可锁定手动选择',async()=>{
 const {$,video,document,tick}=scene({prime:true});
 const other=document.createElement('video');
 Object.assign(other,{paused:false,currentTime:3,duration:23,getBoundingClientRect:()=>({top:0,left:0,right:1100,bottom:700,width:1100,height:700})});
 document.body.prepend(other);for(let i=0;i<12;i++)tick();
 assert.equal($('clock').textContent,'00:00:21.375');assert.match($('videoList').children[0].textContent,/正片/);
 $('videoList').children[1].selected=true;$('videoList').onchange();for(let i=0;i<12;i++)tick();
 assert.equal($('clock').textContent,'00:00:03.000');
});
test('跟随说明随模式切换，按钮悬停显示提示并在移开后隐藏',async()=>{
 const {$,window,load,row}=scene();await load();
 assert.match($('follow').dataset.tip,/暂停滚动/);$('follow').click();
 assert.match($('follow').dataset.tip,/恢复自动滚动/);
 for(const n of ['auto','source','undo','reset','pause','oneSync','open','videoList','save','eye','diff','back'])assert.ok($(n).dataset.tip);
 assert.match(row(0).querySelector('.sync').dataset.tip,/整份/);
 $('auto').dispatchEvent(new window.Event('pointerover',{bubbles:true}));
 await new Promise(resolve=>setTimeout(resolve,355));
 assert.equal($('hoverInfo').hidden,false);
 assert.match($('hoverInfo').textContent,/时间戳/);
 $('auto').dispatchEvent(new window.Event('pointerout',{bubbles:true}));
 assert.equal($('hoverInfo').hidden,true);
});
test('暂停字幕不改变视频，侧栏收起后可恢复、微调并清除补偿',async()=>{
 const {$,video,load,tick}=scene();await load();video.paused=false;
 $('hold').click();assert.equal(video.paused,false);assert.equal($('cap').hidden,true);
 video.currentTime=40;tick();assert.equal($('clock').textContent,'00:00:10.000');
 $('idleMode').children[2].selected=true;$('idleMode').oninput();
 $('close').click();assert.equal($('miniHold').hidden,false);$('miniHold').click();$('cc').click();
 assert.equal($('clock').textContent,'00:00:10.000');assert.equal($('cap').hidden,false);
 assert.match($('delay').textContent,/30.00/);$('steps').children[3].click();assert.equal($('diff').value,'0.100');
 $('clearDelay').click();assert.equal($('clock').textContent,'00:00:40.000');assert.equal($('diff').value,'0.100');
});
test('暂停视频期间的时间不重复扣除，字幕独立保持暂停',async()=>{
 const {$,video,load,tick}=scene();await load();video.paused=false;
 $('hold').click();$('pause').click();assert.equal(video.paused,true);tick();
 assert.equal($('hold').textContent,'恢复字幕');$('hold').click();
 assert.equal($('holdStatus').hidden,true);assert.equal($('clock').textContent,'00:00:10.000');
});
test('行尾手动对齐和底部单次自动对齐，保留撤销',async()=>{
 const {$,video,slider,load,row}=scene({prime:true});await load();
 assert.equal($('align'),null);assert.equal($('oneSync').textContent,'自动对齐（手动）');
 row(2).querySelector('.sync').click();assert.equal($('diff').value,'12.375');
 slider.setAttribute('aria-valuetext','00:13');$('oneSync').click();
 assert.equal($('diff').value,'0.000');assert.equal(video.currentTime,81.375);
 assert.equal($('clock').textContent,'00:00:13.375');assert.match($('cap').textContent,/车站/);
 $('undo').click();assert.equal($('diff').value,'12.375');
});
test('导入整季多选文件，Prime 同页切集后自动匹配',async()=>{
 const {$,document,tick,slider}=scene({prime:true});
 const x=document.createElement('div');x.className='atvwebplayersdk-episode-info';x.textContent='S1 E2 Episode title';
 const name=document.createElement('div');name.className='atvwebplayersdk-title-text';name.textContent='My Series';
 slider.parentElement.append(x,name);
 const scan=async()=>{for(let i=0;i<30;i++)tick();await new Promise(r=>setImmediate(r))};
 await scan();
 const bytes=new TextEncoder().encode(read('demo/preview.srt'));
 $('file').files=['Show.S01E01.srt','Show.S01E02.srt'].map(name=>({name,size:bytes.length,arrayBuffer:async()=>bytes.buffer}));
 $('file').onchange();await scan();
 assert.match($('name').textContent,/S01E02/);
 x.textContent='S1 E1 Start';await scan();assert.match($('name').textContent,/S01E01/);
 x.textContent='S1 E3 New';await scan();assert.equal($('total').textContent,'');
});
test('重新加载同一个页面，恢复文件和手动偏移，不保存暂停补偿',async()=>{
 await import('../vault.js');
 const store={o:{},async get(k){return structuredClone(Object.fromEntries([k].flat().map(x=>[x,this.o[x]])))},async set(o){Object.assign(this.o,structuredClone(o))},async remove(){}};
 const vault=new CinemaVault(store);
 const chrome={runtime:{id:'test',async sendMessage(m){return {ok:true,data:await vault.perform(m)}}}};
 const first=scene({chrome});await first.load();
 async function waitFor(cond){for(let i=0;i<80;i++){if(cond())return;await new Promise(r=>setTimeout(r,10))}throw Error('状态未就绪')}
 await waitFor(()=>first.$('statusMemo').textContent==='已记住');
 first.$('steps').children[3].click();
 first.$('hold').click();first.video.currentTime+=15;first.$('hold').click();
 const second=scene({chrome});await waitFor(()=>second.$('statusMemo').textContent==='已恢复');
 assert.equal(second.$('diff').value,'0.100');
 assert.equal(second.$('clock').textContent,'00:00:10.000');
 assert.equal(second.$('name').textContent,'demo.srt');
});
test('无需密钥的公开搜索和字幕载入面板，文件在本机解析',async()=>{
 const actions=[];
 const chrome={runtime:{id:'test',async sendMessage(m){
  actions.push(m.op);
  if(m.op==='search')return {ok:true,data:{list:[{name:'中文片源',link:'https://example.org/a.srt',filename:'demo.srt'}]}};
  if(m.op==='download')return {ok:true,data:{data:Buffer.from(read('demo/preview.srt')).toString('base64')}};
  return {ok:true,data:{}};
 }}};
 const {$}=scene({chrome});$('searchOnline').click();$('title').value='Example S01E03';$('goSearch').click();
 await new Promise(r=>setImmediate(r));$('results').firstElementChild.click();await new Promise(r=>setTimeout(r,25));
 assert.equal($('name').textContent,'demo.srt');assert.ok(actions.includes('download'));assert.equal($('rows').children.length,6);
});
test('在线搜索失败不改变当前字幕，保留网页搜索和本地导入',async()=>{
 const chrome={runtime:{id:'test',async sendMessage(m){
    if(m.op==='search')return {ok:false,error:'网络断开'};
    return {ok:true,data:{}};
 }}};
 const {$,load,window}=scene({chrome});await load();let address='';
 window.open=url=>address=url;
 $('steps').children[3].click();$('title').value='Example S02E03';$('goSearch').click();
 await new Promise(r=>setImmediate(r));
 assert.match($('resultStatus').textContent,/网络断开/);
 assert.equal($('diff').value,'0.100');assert.equal($('rows').children.length,6);
 $('webSearch').click();assert.match(decodeURIComponent(address),/opensubtitles.com.*Example S02E03/);
 await load('00:09.000 --> 00:12.000\n重新载入');assert.equal($('cap').textContent,'重新载入');
});
function inputEvent(win,type,props){
 const ev=new win.Event(type,{bubbles:true,cancelable:true});Object.assign(ev,props);win.dispatchEvent(ev);return ev;
}
test('只响应 Alt+S 和 Alt+P，不接管其他按键，提示两秒后消失',async()=>{
 const {window,$,load,video}=scene();await load();
 const key=(key,extra={})=>inputEvent(window,'keydown',{key,altKey:true,...extra});
 for(const k of ['o','z','f','ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Enter','Escape'])assert.equal(key(k).defaultPrevented,false);
 assert.equal(key('p',{shiftKey:true}).defaultPrevented,false);
 assert.equal(key('s').defaultPrevented,true);assert.equal($('panel').hidden,true);
 key('s',{repeat:true});assert.ok($('panel').hidden);
 key('p');assert.equal($('hold').textContent,'恢复字幕');assert.equal($('toast').hidden,false);
 video.currentTime+=4;key('p');assert.match($('toast').textContent,/4.0/);
 key('s');assert.equal($('panel').hidden,false);
 await new Promise(r=>setTimeout(r,2050));assert.equal($('toast').hidden,true);
});
test('智能隐藏，经过边缘不触发，停留 500ms 出现，离开后释放区域，完全隐藏不能唤出',async()=>{
 const {window,$,load}=scene();await load();$('close').click();
 const move=(x,y)=>inputEvent(window,'pointermove',{clientX:x,clientY:y,pointerType:'mouse',buttons:0});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 assert.ok($('cc').hidden&&$('miniHold').hidden);
 move(802,260);move(300,250);await wait(530);assert.ok($('cc').hidden);
 move(802,260);await wait(530);assert.ok(!$('cc').hidden&&!$('miniHold').hidden);
 move(720,260);move(215,201);await wait(1550);assert.ok($('cc').hidden&&$('miniHold').hidden);
 $('idleMode').children[1].selected=true;$('idleMode').oninput();move(802,260);await wait(530);assert.ok($('cc').hidden);
});
