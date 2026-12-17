// asbCinema | AGPL-3.0-or-later | 2026-12-17
(()=>{
const autoStart=!!globalThis.asbAutoStart;globalThis.asbAutoStart=false;
if(globalThis.asbCinemaToggle){if(!autoStart)globalThis.asbCinemaToggle();return}
const C=globalThis.asbCinemaCore,hold=new C.SubtitlePause();
const extension=!!globalThis.chrome?.runtime?.id;
async function send(op,params={}){
 if(!extension)return {};
 const response=await chrome.runtime.sendMessage({...params,app:'asbCinema',op});
 if(!response?.ok)throw Error(response?.error||'扩展已重载，请刷新网页');
 return response.data;
}
const {Timeline}=globalThis.asbTime,F=globalThis.asbFormats;
const {PlaybackClock,rank,primeRoot}=globalThis.asbProgress;
const progress=new PlaybackClock();
const host=document.createElement('div');
host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;display:block!important;';
const root=host.attachShadow({mode:'closed'});
// This template is constant. User data only enters the DOM via textContent.
root.innerHTML=`
<style>
/* asbCinema 0.5 — dark glass, green controls */
*{box-sizing:border-box;font:inherit;color:inherit}
[hidden]{display:none!important;pointer-events:none!important}
#ui{
 --green:#30d158;--green-mid:#34c759;--tint:#9bf8ae;--low:#d2ddd6;--line:#ffffff2b;
 --wash:#ffffff12;--over:#ffffff21;--green-wash:rgba(48,209,88,.2);
 --numbers:ui-monospace,"SFMono-Regular",Consolas,monospace;
 color-scheme:dark;pointer-events:none;color:#f9fffb;text-align:left;direction:ltr;letter-spacing:normal;
 font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
}
#panel{
 --pad:17px;pointer-events:auto;position:fixed;inset:14px 14px 14px auto;
 width:min(420px,96vw);max-width:calc(100vw - 28px);display:flex;flex-direction:column;min-height:0;
 overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;container-type:inline-size;
 background:linear-gradient(150deg,#edfef11c,transparent 30%,#06110a14 75%,#edfff510),rgba(14,26,23,.74);
 border:1px solid #e6fff054;border-radius:26px;
 box-shadow:inset 0 1px 1px #ffffff32,inset 0 -1px 1px #ffffff13,0 16px 56px #0005,0 3px 12px #0002;
 -webkit-backdrop-filter:blur(30px) saturate(145%);backdrop-filter:blur(30px) saturate(145%);
}
#grip{position:absolute;width:7px;left:0;top:0;bottom:0;cursor:ew-resize;touch-action:none}
.row{display:flex;align-items:center;gap:7px}.grow{flex:1;min-width:0}.space{justify-content:space-between}
header,footer{padding:15px var(--pad) 0;flex:none}
footer{padding:11px var(--pad) 12px;background:#06171023;border-top:1px solid var(--line)}
button,select,input{
 border:1px solid var(--line);border-radius:11px;padding:6px 9px;min-width:0;background:var(--wash);
 color:inherit;font-size:13px;line-height:1.45;transition:background .16s,border-color .16s,color .16s
}
button,select{cursor:pointer}button{white-space:nowrap;position:relative}
button:hover:not(:disabled),select:hover{background:var(--over);border-color:#ffffff50}
button:disabled{opacity:.46;cursor:default}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--tint);outline-offset:1px}
button.primary{background:linear-gradient(170deg,#58e377,var(--green) 55%,var(--green-mid));border-color:#a2f8ae88;color:#06250f;font-weight:650;box-shadow:inset 0 1px #ffffff52,0 3px 14px #0e982322}
button.primary:hover:not(:disabled){background:#62eb81;border-color:#a8f5b7}
button.flat{background:transparent;border-color:transparent;padding:4px 6px}
small,.small{font-size:12px;color:var(--low)}
button svg,.brand svg,#lookup svg{pointer-events:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;vertical-align:middle}
.brand{display:flex;gap:9px;align-items:center}
.brand strong{font-size:19px;font-weight:650;letter-spacing:.02em}
.brand em{border:1.7px solid currentColor;font:700 13px/18px Arial;padding:0 4px;border-radius:6px}
.tools{display:flex;align-items:center;gap:3px}
.tools button{width:32px;height:32px;padding:0;display:grid;place-items:center;border-radius:50%}
#close{margin-left:3px;background:var(--wash)}
#settings[aria-expanded=true],#searchOnline[aria-expanded=true],#eye[aria-pressed=true]{background:var(--green-wash);color:var(--tint)}
#eye:not([aria-pressed=true]) .strike{display:none}
#episodeBar{margin:5px 0 12px;color:var(--low);font-size:13px;min-height:18px}
#episodeName,#name{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;display:block}
#statusMemo{color:var(--tint);font-size:12px;white-space:nowrap}
.actions button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;min-height:35px;font-weight:550;border-radius:13px;padding:5px 4px;box-shadow:inset 0 1px 0 #ffffff16}
#archive,#videoList{width:100%;margin-top:7px;overflow:hidden;text-overflow:ellipsis}
option{background:#17261f;color:#f5fff7}
#name{margin:9px 1px;color:var(--low);font-size:12px}
#lookup{padding:2px 5px 2px 12px;min-height:36px;border-radius:13px;background:#06141035;border:1px solid var(--line);color:var(--low)}
#lookup:focus-within{border-color:var(--green)}
#query{background:none;border:0;outline:0;padding:3px 0;color:white;font-size:14px}
input::placeholder{color:var(--low);opacity:.85}
#lookup button{display:grid;place-items:center;padding:3px;min-height:26px}
#count{font:11px var(--numbers)}
#syncLine{padding:10px var(--pad) 0;line-height:1.4}
#auto{position:relative;color:var(--low);border:0;background:none;padding:0;display:flex;align-items:center;gap:7px;min-height:25px}
#auto::before{content:"";display:inline-block;width:32px;height:19px;border-radius:20px;background:#ffffff45;transition:background .18s}
#auto::after{position:absolute;content:"";width:15px;height:15px;background:white;border-radius:50%;box-shadow:0 1px 3px #0005;left:2px;transition:transform .18s}
#auto[aria-pressed=true]{color:white}#auto[aria-pressed=true]::before{background:var(--green)}
#auto[aria-pressed=true]::after{transform:translateX(13px)}
#source{text-align:right;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
#meta{padding:4px var(--pad) 8px;border-bottom:1px solid var(--line)}
#clock{color:white;font:550 14px var(--numbers)}
#follow{min-height:24px;padding:2px 9px;color:var(--tint);font-size:12px;border-radius:15px}
#follow[aria-pressed=true]{background:var(--green-wash)}
#rows{flex:1;min-height:98px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#ffffff36 transparent;padding:7px 9px;background:#07171118}
.cue{display:flex;align-items:center;gap:8px;padding:4px 8px;min-height:42px;border-radius:11px;border:1px solid transparent;content-visibility:auto;contain-intrinsic-size:auto 44px}
.cue:hover{background:var(--wash)}
.cue.chosen:not(.live){border-color:#ffffff4d;background:var(--wash)}
.cue.live{background:linear-gradient(100deg,rgba(48,209,88,.34),rgba(48,209,88,.16));border-color:#9cfcb35e;box-shadow:inset 0 1px #ffffff17}
.cue.hit .words{text-decoration:underline;text-decoration-color:#aafcbb;text-underline-offset:4px}
.cue button{border:none;background:none;font-size:12px;padding:3px 2px}
.cue .time{font:12px/1.5 var(--numbers);color:var(--low);padding:4px 1px}
.time span:first-child{display:none}
.cue .words{text-align:left;flex:1;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14.5px;line-height:1.55;padding:4px 1px;color:#fff}
.cue .words:hover{background:transparent}
.cue.live .words{font-weight:650}
.cue .sync{color:var(--low);padding:4px 7px;border-radius:9px}
.cue.live .time,.cue.live .sync,.cue.chosen .time{color:#ccffd6}
.cue .sync:hover:not(:disabled){background:var(--green);color:#092312}
#blank{padding:42px 16px;line-height:1.8;color:var(--low);text-align:center}
.adjust{font-size:13px;color:var(--low)}
#diff{width:82px;font:14px var(--numbers);text-align:center;background:#07160e2b;color:white;padding:5px 6px;appearance:textfield}
#diff::-webkit-inner-spin-button,#diff::-webkit-outer-spin-button{appearance:none}
.adjust button{padding:4px 6px;min-height:29px;border:none;background:none;font-size:12px}
#steps{margin:10px 0;gap:5px}#steps button{flex:1;min-height:31px;padding:6px 0;font:13px var(--numbers)}
.bottom button{min-height:37px;padding:5px 7px;border-radius:13px}
#pause,#hold{flex:1}#oneSync{padding:5px 12px}
#holdStatus{font-size:12px;color:var(--tint);padding:0 0 7px}
#hold[aria-pressed=true],#miniHold[aria-pressed=true]{background:var(--green);color:#072514}
#hint{font-size:11.5px;text-align:center;min-height:17px;margin-top:8px;overflow-wrap:anywhere}
#prefs,#online{margin-top:10px;padding:10px 12px;border-radius:16px;background:#06171054;max-height:30vh;overflow:auto;overscroll-behavior:contain}
#prefs label,#online label{display:flex;align-items:center;gap:8px;margin:6px 0;font-size:13px}
#prefs select{padding:4px 6px}#idleMode,#prefs input[type=range]{flex:1;min-width:45px}
input{accent-color:var(--green)}#color{width:38px;height:27px;padding:2px}
#px,#pct{font-variant-numeric:tabular-nums}
#results button{display:block;width:100%;text-align:left;white-space:normal;overflow-wrap:anywhere;margin:6px 0}
#results small,#resultStatus{display:block;margin-top:5px}
#online a{color:var(--tint)}#online .row{margin-top:5px}
#cap{position:fixed;pointer-events:none;text-align:center;font-family:"Microsoft YaHei",sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;font-weight:650;line-height:1.35;-webkit-text-stroke:2.5px #111;paint-order:stroke fill;text-shadow:1px 2px 3px #000,-1px -1px 2px #000,0 0 4px #000}
#hoverInfo{position:fixed;z-index:10;pointer-events:none;padding:8px 11px;border-radius:11px;max-width:min(270px,85vw);background:#f4fbf7;color:#15241a;box-shadow:0 4px 18px #0004;font-size:13px;line-height:1.5;white-space:normal}
#cc,#miniHold,#toast{position:fixed;background:#102017c9;color:white;border:1px solid #ffffff52;backdrop-filter:blur(20px) saturate(1.35);box-shadow:0 3px 14px #0003,inset 0 1px #ffffff12;min-height:34px;border-radius:14px;animation:popIn .16s ease-out}
#cc,#miniHold{pointer-events:auto}#cc{width:48px;font:700 14px Arial}#miniHold{width:86px}
#cc:hover,#miniHold:hover{background:#172e24ee}
#toast{pointer-events:none;padding:8px 14px;max-width:75vw;font-size:13px}
#toast::before{content:"";display:inline-block;width:8px;height:8px;background:var(--green);border-radius:50%;margin-right:8px}
@keyframes popIn{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:translateY(0)}}
@supports not (backdrop-filter:blur(1px)){#panel,#cc,#miniHold,#toast{background:#14241e}}
@media(prefers-reduced-transparency:reduce){#panel,#cc,#miniHold,#toast{background:#14241e;backdrop-filter:none}}
@media(prefers-reduced-motion:reduce){#ui *{transition:none!important;animation:none!important}}
@container(max-width:366px){
 header,footer,#syncLine,#meta{--pad:10px}.row{gap:4px}.actions svg{display:none}
 .actions button,.bottom button,#oneSync,#online button{font-size:12px;padding:5px 4px}
 .adjust button{padding:3px}#diff{width:65px}.cue{gap:4px;padding:4px 6px}
 #total{font-size:11px}#panel .tools button{width:28px}#steps{gap:3px}
}
@media(max-height:700px){
 #panel{top:5px;bottom:5px}header{padding-top:9px}footer{padding-top:8px;padding-bottom:7px}
 #name,#steps,#episodeBar{margin:5px 0}#hint{margin-top:4px}#syncLine{padding-top:6px}
}
</style>
<section id="ui" lang="zh-CN">
<div id="hoverInfo" role="tooltip" hidden></div>
<div id="toast" role="status" hidden></div>
<div id="cap" hidden></div>
<button id="cc" hidden title="打开字幕面板 (Alt+S)">CC</button>
<button id="miniHold" hidden>暂停字幕</button>
<aside id="panel" aria-label="字幕管理">
<div id="grip"></div>
<header>
<div class="row space">
<div class="brand"><em>CC</em><strong>观影字幕</strong></div>
<div class="tools">
<button id="eye" class="flat" aria-label="隐藏字幕" aria-pressed="false"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="strike" d="M3 3L21 21"/></svg></button>
<button id="settings" class="flat" aria-label="字幕样式和悬浮按钮" aria-expanded="false" aria-controls="prefs"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 5h8m4 0h6M3 12h3m5 0h10M3 19h11m4 0h3"/><circle cx="13" cy="5" r="2"/><circle cx="8.5" cy="12" r="2"/><circle cx="16" cy="19" r="2"/></svg></button>
<button id="options" class="flat" aria-label="扩展设置"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.8 2h4.4l.6 2.4 2.1 1.2 2.4-.6 2.2 3.8-1.8 1.9v2.6l1.8 1.9-2.2 3.8-2.4-.6-2.1 1.2-.6 2.4H9.8l-.6-2.4-2.1-1.2-2.4.6-2.2-3.8 1.8-1.9v-2.6L2.5 8.8 4.7 5l2.4.6 2.1-1.2z"/><circle cx="12" cy="12" r="3.5"/></svg></button>
<button id="close" class="flat" aria-label="收起面板"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
</div></div>
<div class="row" id="episodeBar"><span id="episodeName" class="grow">当前视频</span><span id="statusMemo"></span></div>
<div class="row actions">
<button id="open"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 7V5a1 1 0 0 1 1-1h6l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Zm0 3h20"/></svg>打开字幕</button>
<button id="searchOnline" aria-expanded="false" aria-controls="online"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.5"/><path d="M3 12h18M12 2.5c-6 4-6 15 0 19 6-4 6-15 0-19Z"/></svg>网上找字幕</button>
<button id="save"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5M12 15V3m-5 5 5-5 5 5"/></svg>导出 SRT</button></div>
<input type="file" accept=".srt,.vtt,.ass,.ssa,.zip" id="file" multiple hidden>
<select id="videoList" aria-label="选择视频" hidden></select>
<select id="archive" aria-label="选择压缩包内的字幕" hidden></select>
<div id="online" hidden>
<div class="row"><input id="title" class="grow" placeholder="片名、年份或 S01E01"><button class="primary" id="goSearch">站内搜索</button></div>
<div class="row"><select id="site" class="grow"><option value="free">免密钥 · OpenSubtitles</option><option value="link">粘贴字幕直链</option><option value="assrt">射手网（伪）</option><option value="subdl">SubDL</option><option value="open">OpenSubtitles 网页</option></select>
<button id="apiSettings">来源设置</button><button id="webSearch">网页搜索</button></div>
<div class="row" id="freeRow"><label><input id="allLang" type="checkbox">显示全部语言</label><small>默认中文 · 剧集请带 S01E02</small></div>
<div class="row" id="languageRow"  hidden><label>语言代码 <input id="language" class="grow" placeholder="留空全部，例如 EN"></label></div>
<small id="resultStatus">公开搜索使用 Cinemeta 和 OpenSubtitles v3，支持英文片名或 IMDb 编号。请自行核实字幕来源。</small>
<div id="results"></div>
<small>字幕服务由 <a href="https://assrt.net/" rel="noreferrer" target="_blank">assrt.net</a> 和 <a href="https://subdl.com/" rel="noreferrer" target="_blank">SubDL</a> 提供。</small></div>
<div id="prefs" hidden>
<label>悬浮按钮<select id="idleMode"><option value="smart">智能隐藏</option><option value="never">完全隐藏</option><option value="always">始终显示</option></select></label>
<small>智能隐藏时，在视频右边缘中段停留半秒即可显示。</small>
<label>字号<input id="size" type="range" min="14" max="64" value="30"><span id="px"></span></label>
<label>离底<input id="bottom" type="range" min="2" max="70" value="12"><span id="pct"></span></label>
<label>字色<input id="color" type="color" value="#ffffff">编码<select class="grow" id="encoding"><option value="auto">自动</option><option value="utf-8">UTF-8</option><option value="gb18030">GB18030</option><option value="big5">Big5</option></select></label>
<small>Alt+S 收起或展开 · Alt+P 暂停字幕</small>
</div>
<small id="name">可拖入 SRT、VTT、ASS、SSA 或 ZIP</small>
<div class="row" id="lookup"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input id="query" class="grow" aria-label="搜索字幕内容" placeholder="搜索字幕内容" autocomplete="off"><small id="count"></small>
<button id="prev" class="flat" aria-label="上一个结果"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 15 6-6 6 6"/></svg></button><button id="next" class="flat" aria-label="下一个结果"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg></button></div>
</header>
<div class="row space" id="syncLine"><button id="auto" aria-pressed="true">自动对齐</button><small id="source" class="grow">视频计时</small></div>
<div class="row small space" id="meta"><span id="clock">等待视频</span><span id="total"></span><button id="follow" class="flat accent">跟随中</button></div>
<div id="rows" tabindex="0" aria-label="全部对白"></div>
<footer>
<div class="row adjust"><span class="grow">偏移 <input id="diff" value="0.000" aria-label="偏移秒数" type="number" step="0.1"> 秒</span><button id="back">回看 3 秒</button><button id="undo">撤销</button><button id="reset">归零</button></div>
<div class="row" id="steps"></div>
<div class="row" id="holdStatus" hidden><span id="delay" class="grow"></span><button id="clearDelay" class="flat">清除补偿</button></div>
<div class="row bottom"><button id="pause">暂停视频</button><button id="hold" aria-pressed="false">暂停字幕</button><button id="oneSync" class="primary">自动对齐（手动）</button></div>
<div id="hint" class="small" role="status">点正文选句，点时间跳转，点对齐只移动字幕。</div>
</footer></aside></section>`;

const $=id=>root.getElementById(id), el=(name,cls,txt)=>{
 const node=document.createElement(name);node.className=cls;node.textContent=txt;return node;
};
const action=(id,fn)=>$(id).addEventListener('click',fn);
const panel=$('panel'),rows=$('rows'),cap=$('cap'),cc=$('cc');
const hint=t=>$('hint').textContent=t;
let video=null, videos=[], tl=new Timeline([]),selected=-1,following=true;
let matches=[],matchIndex=-1,active=[],lastNear=-1,visible=true,entries=[],source,fileName='',job=0;
const mediaNow=()=>progress.read(video,Date.now());
const now=()=>{
 const pos=mediaNow();
 hold.check(progress.correction,Date.now());
 return hold.time(pos);
};
let meta=C.identify(document,location),candidate='',confirmCount=0,recordToken='',netJob=0,fromMemory=false;
let packGroup='',savedOffset=0;
const memo=t=>$('statusMemo').textContent=t;
const restoreAllowed=()=>extension&&!!meta.group&&location.protocol!=='file:';
const sourceName=()=>$('site').value||'free';
let pinned=null;
const tips={
 cc:'打开字幕面板。Alt+S 可快速切换。',close:'收起面板，字幕仍然显示。按 Alt+S 重新展开。',
 grip:'向左或向右拖动，调整字幕列表宽度。',open:'可多选整季字幕或导入 ZIP，按季集匹配。',
 eye:'隐藏或恢复字幕，当前时间和偏移不会改变。',settings:'字幕样式与悬浮按钮。可调整字号、颜色、位置和文件编码。',
 searchOnline:'默认免密钥搜索，也支持粘贴公开字幕直链。',goSearch:'将当前输入的片名发送给选定字幕站，仅在点击后联网。',
 options:'扩展设置 · 字幕记忆、自动恢复与在线字幕来源。',apiSettings:'打开独立扩展设置页。密钥不要填入网页搜索框。',
 webSearch:'在新标签页搜索。无需提供 API 密钥。',episodeName:'从正片标题识别剧名和季集。若无法确定，请手动选择文件。',
 oneSync:'手动读取一次正片进度，用原始字幕时间定位。清除手动偏移，可撤销。不会移动视频。',
 hold:'仅冻结字幕并暂时隐藏，视频继续。再次点击按实际播放进度恢复。快捷键 Alt+P。',
 miniHold:'暂停或恢复字幕，视频不受影响。Alt+P。',clearDelay:'移除这次观看的全部字幕暂停补偿，保留手动偏移。',
 statusMemo:'本地字幕记忆。设置里可关闭或清空，暂停补偿不会跨会话保存。',
 save:'导出应用了手动偏移的 SRT。播放器的临时时钟补偿不会写入文件。',
 videoList:'自动优先选择正片。也可以手动指定视频，选中后保持绑定。',archive:'选择压缩包中与本集对应的字幕文件。',
 query:'搜索整份字幕并保留上下文。用右侧按钮切换结果。',
 prev:'上一个匹配位置。不会跳转视频。',next:'下一个匹配位置。不会跳转视频。',
 diff:'手动偏移作用于整份字幕。正数让字幕延后，负数让字幕提前。',
 undo:'撤销上一次手动对齐或微调。',reset:'把手动偏移恢复为零，保留自动对齐。',
 back:'回退 3 秒并播放，方便再听一次对白。',pause:'暂停或继续播放。建议在人物开口时暂停，再手动对齐。',

 clock:'用于匹配字幕的计时，已扣除暂停字幕的临时补偿。列表中显示文件原始时间。',
 encoding:'重新解码当前文件。中文乱码时可尝试 GB18030 或 Big5。'
};
function tip(node,text){
 if(node.dataset.tip===text)return;
 node.dataset.tip=text;node.setAttribute('aria-description',text);node.removeAttribute('title');
}
for(const [id,t] of Object.entries(tips))tip($(id),t);
const bubble=$('hoverInfo');let helpTarget=null,helpTimer;
function hideTip(){
 clearTimeout(helpTimer);bubble.hidden=true;helpTarget=null;
}
function showTip(e){
 const n=e.target.closest?.('[data-tip]');if(!n||n===helpTarget)return;
 hideTip();helpTarget=n;
 helpTimer=setTimeout(()=>{
   if(!n.isConnected||helpTarget!==n)return;
   const r=n.getBoundingClientRect();bubble.textContent=n.dataset.tip;bubble.hidden=false;
   const w=bubble.offsetWidth,h=bubble.offsetHeight;
   bubble.style.left=Math.max(6,Math.min(innerWidth-w-6,(r.left+r.right-w)/2))+'px';
   bubble.style.top=Math.max(6,Math.min(innerHeight-h-6,r.top>=h+10?r.top-h-7:r.bottom+7))+'px';
 },320);
}
root.addEventListener('pointerover',showTip,true);
root.addEventListener('pointerout',e=>{if(helpTarget&&!helpTarget.contains(e.relatedTarget))hideTip()},true);
for(const ev of ['pointerdown','keydown','wheel','scroll','focusout'])root.addEventListener(ev,hideTip,true);
function summary(){
 const source=$('source'),d=progress.correction;
 const x=d?(' · '+(d>0?'+':'−')+(Math.abs(d)/1000).toFixed(2)+' 秒'):'';
 const status=!video?'等待视频':!progress.enabled?(d?'单次校准'+x:'视频计时'):({
   bar:'正片进度',checking:'核对进度中',held:'沿用校准',media:'视频计时'
 })[progress.mode]+x;
 if(source.textContent!==status)source.textContent=status;
 tip(source,!progress.enabled?'已关闭持续校准。手动触发的单次校准仍可生效。':progress.mode==='bar'?
  '已读取当前播放器进度。显示的补偿是正片时间与视频计时的差值，手动偏移单独保留。':
  progress.mode==='held'?'进度条暂时不可读，沿用最近校准。移动鼠标显示播放器控件可重新核对。':
  progress.mode==='checking'?'正在等待稳定的进度条读数，避免拖动时误校准。':'暂未读到正片进度，使用视频时间。把鼠标移到播放器上可唤出进度条。');
 tip($('auto'),progress.enabled?'自动匹配正片进度和字幕时间戳。点击关闭，改用视频自身计时。手动偏移会保留。':'点击开启，使用网页正片进度匹配字幕。此功能不识别语音。');
}
function followTip(){
 $('follow').setAttribute('aria-pressed',String(following));
 tip($('follow'),following?'列表随当前对白滚动。点击可暂停滚动，不影响字幕同步。':'返回当前对白并恢复自动滚动，不改变视频进度或字幕偏移。');
}
followTip();
action('auto',()=>{
 if(hold.paused){hint('请先恢复字幕再更改自动对齐。');return}
 progress.toggle();$('auto').setAttribute('aria-pressed',String(progress.enabled));

 lastNear=-1;update();
 hint(progress.enabled?'优先使用进度条。片源不同仍可手动校准。':'使用视频自身计时。手动偏移保持不变。');
});
const scroll=i=>rows.children[i]?.scrollIntoView({block:'center',behavior:'instant'});
function follow(yes){
 following=yes;followTip();$('follow').textContent=yes?'跟随中':'定位当前';
 if(yes){lastNear=-1;update()}
}
function select(i,center=false){
 rows.children[selected]?.classList.remove('chosen');
 selected=i;rows.children[i]?.classList.add('chosen');
 if(center)scroll(i);
}
// Listen without placing an invisible element over the site's controls.
let floatMode='smart',reveal=false,openTimer=0,closeTimer=0,toastTimer=0,hotRect=null;
function updateFloat(){
 const show=!!(panel.hidden&&video&&hotRect&&(floatMode==='always'||(floatMode==='smart'&&reveal)));
 const mini=$('miniHold');
 if(cc.hidden===show)cc.hidden=!show;
 const showMini=show&&!!tl.rows.length;
 if(mini.hidden===showMini)mini.hidden=!showMini;
 if(!show&&(helpTarget===cc||helpTarget===mini))hideTip();
}
function cancelOpen(){clearTimeout(openTimer);openTimer=0}
function cancelClose(){clearTimeout(closeTimer);closeTimer=0}
function hideFloat(){cancelOpen();cancelClose();reveal=false;if(hotRect)hotRect.anchor=null;updateFloat()}
function away(){
 cancelOpen();
 if(reveal&&!closeTimer)closeTimer=setTimeout(hideFloat,1500);
}
function pointer(e){
 if(floatMode!=='smart'||!panel.hidden||!hotRect||e.pointerType==='touch'||e.buttons)return;
 const {x,y}=hotRect;
 const dx=x-e.clientX,dy=Math.abs(e.clientY-y);
 if(reveal&&dx>=0&&dx<=172&&Math.abs(e.clientY-(hotRect.anchor??y))<=35){cancelClose();return}
 if(reveal||dx<0||dx>20||dy>hotRect.zone){away();return}
 if(!openTimer&&!reveal){
  hotRect.anchor=e.clientY;
  openTimer=setTimeout(()=>{
   openTimer=0;reveal=true;layout();
  },500);
 }
}
window.addEventListener('pointermove',pointer,{capture:true,passive:true});
window.addEventListener('pointerdown',cancelOpen,{capture:true,passive:true});
window.addEventListener('pointerout',e=>{if(!e.relatedTarget)away()},true);
window.addEventListener('blur',hideFloat);
window.addEventListener('resize',hideFloat);
document.addEventListener('visibilitychange',hideFloat);
function toast(text){
 const n=$('toast');n.textContent=text;n.hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{n.hidden=true},2000);
}

function setOpen(open){
 hideTip();panel.hidden=!open;hideFloat();holdUI();
 if(open&&following){lastNear=-1;update()}
 layout();
}
globalThis.asbCinemaToggle=()=>setOpen(panel.hidden);
function bind(v){
 if(video===v)return;
 video=v;progress.reset();lastNear=-1;hideFloat();
 
 update();layout();
}
function scan(){
 const list=Array.from(document.querySelectorAll('video'));
 if(!list.includes(pinned))pinned=null;
 const best=list.map(v=>[v,rank(v)]).sort((a,b)=>b[1]-a[1])[0]?.[0]||null;
 const picker=$('videoList');
 if(videos.length!==list.length||list.some((v,i)=>v!==videos[i])){
   videos=list;
   const def=el('option','','自动选择正片');def.value='auto';
   picker.replaceChildren(def,...list.map((v,i)=>{
      const opt=el('option','','视频 '+(i+1));opt.value=String(i);return opt;
   }));
   picker.hidden=list.length<=1;
 }
 bind(pinned||(hold.paused&&list.includes(video)?video:best));
 const short=s=>Number.isFinite(s)?F.stamp(s*1000).split('.')[0].replace(/^00:/,''):'--:--';
 list.forEach((v,i)=>{
   const opt=picker.children[i+1];
   const state=v.ended?'结束':v.paused?'暂停':'播放中';
   const label='视频 '+(i+1)+(primeRoot(v)?' · 正片':'')+' · '+state+' · '+short(v.currentTime)+' / '+short(v.duration);
   if(opt.textContent!==label)opt.textContent=label;
 });
 if(best){
   const def=picker.children[0],name='自动选择 · '+picker.children[list.indexOf(best)+1].textContent;
   if(def.textContent!==name)def.textContent=name;
 }
 const chosen=pinned?String(list.indexOf(pinned)):'auto';
 if(picker.value!==chosen)picker.value=chosen;
}
function mount(){
 const f=document.fullscreenElement;
 const target=f&&f.tagName!=='VIDEO'?f:document.documentElement;
 if(host.parentNode!==target)target.append(host);
 if(f?.tagName==='VIDEO')hint('原生视频全屏可能遮挡字幕，请改用网页全屏。');
 layout();
}
function layout(){
 const r=video?.getBoundingClientRect();
 const showing=r&&r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.top<innerHeight&&r.left<innerWidth;
 const x=showing?r.left:0,y=showing?r.top:0,w=showing?r.width:innerWidth,h=showing?r.height:innerHeight;
 const edge=panel.hidden?x+w:panel.getBoundingClientRect().left;
 const width=edge-x>w*.35?Math.min(w,edge-x):w;
 const pos=(e,k,v)=>{const str=Math.round(v)+'px';if(e.style[k]!==str)e.style[k]=str};
 const right=Math.min(x+w,innerWidth),upper=Math.max(y,0),lower=Math.min(y+h,innerHeight);
 const mid=(upper+lower)/2;
 if(!showing||lower-upper<72||right-Math.max(0,x)<175){
   hotRect=null;hideFloat();
 }else{
   if(hotRect&&(Math.abs(hotRect.x-right)>3||Math.abs(hotRect.y-mid)>6))hideFloat();
   hotRect={x:right,y:mid,zone:Math.min(115,(lower-upper)*.22),anchor:hotRect?.anchor};
   const cy=Math.round(Math.min(lower-28,Math.max(upper+28,hotRect.anchor??mid)));
   pos(cc,'left',right-62);pos(cc,'top',cy-17);
   pos($('miniHold'),'left',right-155);pos($('miniHold'),'top',cy-17);
   pos($('toast'),'left',Math.max(x,0)+16);pos($('toast'),'top',upper+18);
 }
 updateFloat();
 pos(cap,'left',x+width*.04);pos(cap,'width',width*.92);
 pos(cap,'bottom',innerHeight-y-h+h*Number($('bottom').value)/100);
 pos(cap,'fontSize',Math.min(Number($('size').value),Math.max(14,width/16)));
 cap.style.color=$('color').value;
 cap.hidden=hold.paused||!showing||!visible||!cap.textContent;
}
function update(){
 const t=now(), current=video?tl.at(t):[], val=current.map(c=>c.text).join('\n');
 if(cap.textContent!==val){cap.textContent=val;layout()}
 holdUI();if(panel.hidden)return;
 summary();
 const txt=video?F.stamp(t):'等待网页视频';
 if($('clock').textContent!==txt)$('clock').textContent=txt;
 const playText=video?.paused?'播放视频':'暂停视频';
 if($('pause').textContent!==playText)$('pause').textContent=playText;
 for(const id of ['pause','back'])$(id).disabled=!video;

 const indices=current.map(c=>c.index);
 if(active.join()!==indices.join()){
  active.forEach(i=>rows.children[i]?.classList.remove('live'));
  active=indices;
  indices.forEach(i=>rows.children[i]?.classList.add('live'));
 }
 if(tl.rows.length&&following&&video){
  const near=current[0]?.index??tl.near(t);
  if(near!==lastNear){lastNear=near;select(near,true)}
 }
}
function find(direction=0){
 if(direction===0){
   matches.forEach(i=>rows.children[i]?.classList.remove('hit'));
   matches=tl.find($('query').value);
   matches.forEach(i=>rows.children[i]?.classList.add('hit'));
   matchIndex=matches.length?0:-1;
 }else if(matches.length)matchIndex=(matchIndex+direction+matches.length)%matches.length;
 $('count').textContent=$('query').value?((matchIndex+1)+'/'+matches.length):'';
 if(matches.length){follow(false);select(matches[matchIndex],true)}
}
function render(){
 const group=document.createDocumentFragment();
 active=[];lastNear=-1;
 if(!tl.rows.length){
   const empty=el('div','', '打开字幕，或将文件拖到面板里。');empty.id='blank';group.append(empty);
 }
 for(const cue of tl.rows){
   const line=el('div','cue','');
   line.dataset.i=String(cue.index);
   const jump=el('button','time','');
   tip(jump,'第 '+(cue.index+1)+' 句 · 原始时间 '+F.stamp(cue.originalStart)+'。点击跳转到校准后的播放位置。');
   jump.append(el('span','','#'+(cue.index+1)),el('span','',F.stamp(cue.originalStart).replace(/^00:/,'')));
   const words=el('button','flat words',cue.text);tip(words,'单击选中，点行尾按钮对齐。双击跳转并播放。');
   const align=el('button','sync','对齐');tip(align,'将这句开头对齐当前正片进度，整份字幕一起移动。');
   line.append(jump,words,align);group.append(line);
 }
 rows.replaceChildren(group);
 $('total').textContent=tl.rows.length?tl.rows.length+' 句 · 原始时间':'';
 $('query').value='';matches=[];find();select(-1);syncUI();
}
function syncUI(message){
 if(message)persistOffset();
 $('diff').value=(tl.offset/1000).toFixed(3);
 $('diff').disabled=!tl.rows.length;
 $('undo').disabled=!tl.history.length;
 $('save').disabled=!tl.rows.length;$('reset').disabled=!tl.offset;
 if(message)hint(message);
 lastNear=-1;update();
}
function align(i){
 if(hold.paused){hint('请先恢复字幕，再对齐对白。');return}
 if(i<0||!tl.rows[i]||!video||!Number.isFinite(video.currentTime)){hint('请先播放视频并选中一句字幕');return}
 const t=now();
 tl.align(i,t);select(i);follow(true);
 syncUI('已将第 '+(i+1)+' 句对齐到 '+F.stamp(t)+'，整份字幕同步移动。');
}
function shift(ms){if(tl.rows.length){tl.set(ms);syncUI('全片偏移已更新，正数表示字幕延后。')}}
function seek(t,play=false){
 if(hold.paused){hint('请先恢复字幕再跳转。');return}
 if(!video)return;
 try{
  progress.afterSeek(Date.now());video.currentTime=progress.toMedia(t+hold.delay)/1000;if(play)video.play()?.catch(()=>hint('请使用播放器继续播放'));
  follow(true);
 }catch{hint('此播放器限制跳转，仍可使用对齐功能。')}
}
function jumpFrom(e,dbl){
 const row=e.target.closest('.cue');if(!row)return;
 const i=Number(row.dataset.i);
 if(e.target.closest('.sync')){if(!dbl)align(i);return}
 if(dbl||e.target.closest('.time')){seek(tl.rows[i].start,dbl);return}
 follow(false);select(i);rows.focus({preventScroll:true});
 hint('第 '+(i+1)+' 句 · 校准后 '+F.stamp(tl.rows[i].start)+' · 点击行尾对齐');
}
rows.onclick=e=>jumpFrom(e,false);
rows.ondblclick=e=>jumpFrom(e,true);
for(const event of ['wheel','touchmove','pointerdown'])rows.addEventListener(event,()=>follow(false),{passive:true});
function holdUI(){
 const paused=hold.paused;
 for(const id of ['hold','miniHold']){
  const b=$(id),word=paused?'恢复字幕':'暂停字幕';
  if(b.textContent!==word)b.textContent=word;
  b.disabled=(!video||!tl.rows.length)&&!paused;
  if(b.getAttribute('aria-pressed')!==String(paused))b.setAttribute('aria-pressed',String(paused));
 }
 updateFloat();
 $('holdStatus').hidden=!paused&&!hold.delay;
 $('clearDelay').hidden=paused;
 const s=paused?'字幕计时已冻结 · Alt+P 恢复':'本次暂停补偿 +'+(hold.delay/1000).toFixed(2)+' 秒';
 if($('delay').textContent!==s)$('delay').textContent=s;
 $('oneSync').disabled=paused||!video||!tl.rows.length;
}
function toggleHold(){
 if(!video||!tl.rows.length){hint('请先载入字幕并打开视频。');return}
 const pos=mediaNow();
 if(!hold.paused){
  hold.freeze(pos);toast('字幕已暂停');hint('已暂停并隐藏字幕，视频不受影响。正片继续时按 Alt+P 恢复。');
 }else{
  const diff=hold.resume(pos,progress.correction,Date.now(),progress.enabled);
  toast('字幕已恢复 · 补偿 '+(diff/1000).toFixed(1)+' 秒');
  hint('已恢复字幕。本次补偿 '+(diff/1000).toFixed(2)+' 秒，可用下方按钮微调。');
 }
 lastNear=-1;update();layout();
}
action('hold',toggleHold);action('miniHold',toggleHold);
action('clearDelay',()=>{hold.clear();lastNear=-1;update();layout();hint('已清除临时补偿，手动偏移不变。')});
action('oneSync',()=>{
 if(!video||hold.paused||!tl.rows.length)return;
 const raw=Math.round(video.currentTime*1000);
 const snapshot=globalThis.asbProgress.sample(video);
 if(!Number.isFinite(raw)||video.seeking){hint('播放器正在跳转，请稍后再试。');return}
 const old=progress.correction;
 progress.reset();progress.src=video.currentSrc;
 if(snapshot)progress.observe(raw,snapshot,Date.now(),true,false);
 progress.next=Date.now()+400;
 // Do not double-compensate a break if the visible control has already accounted for it.
 if(snapshot&&old>progress.correction)hold.delay=Math.max(0,hold.delay-(old-progress.correction));
 hold.pending=null;
 const changed=tl.offset!==0;
 if(changed)tl.set(0);
 $('query').value='';find();follow(true);
 syncUI('已按'+(snapshot?'正片进度':'视频计时')+'匹配 '+F.stamp(now())+(changed?'，手动偏移已归零，可撤销。':'。'));
});
function showTitle(){
 const line=[meta.name,meta.tag].filter(Boolean).join(' · ')||'当前视频';
 $('episodeName').textContent=line;tip($('episodeName'),line+'。整季导入后按季集对应。');
}
function checkTitle(){
 const next=C.identify(document,location);
 if(next.key===meta.key){candidate='';confirmCount=0;return}
 // Prime hides its episode label together with the playback controls.
 if(meta.episode&&!next.episode&&meta.route===next.route&&/amazon\.|primevideo\./.test(location.hostname||''))return;
 if(candidate!==next.key){candidate=next.key;confirmCount=1;return}
 if(++confirmCount<2)return;
 candidate='';confirmCount=0;
 const changedSeries=meta.group!==next.group;
 const upgrade=!meta.episode&&next.episode&&meta.route===next.route;
 meta=next;showTitle();netJob++;job++;progress.reset();hold.clear();
 $('results').replaceChildren();$('online').hidden=true;expanded();$('title').value='';
 if(changedSeries&&!upgrade){entries=[];packGroup='';$('archive').hidden=true}
 if(upgrade&&source&&!fromMemory&&entries.length<=1){rememberCurrent();return}
 if(upgrade&&entries.length){
   packGroup=meta.group;
   if(entries.length>1)rememberSeason(entries,meta,$('encoding').value);
 }
 recordToken='';source=null;fileName='';tl=new Timeline([]);memo('');following=true;
 $('name').textContent='新影片 · 等待匹配字幕';render();restore();
}
function install(bytes,name,keep=false,record=null){
 const next=new Timeline(F.parse(F.decode(bytes,$('encoding').value)));
 if(keep)next.set(tl.offset,false);
 else{hold.clear();next.set(record?.offset||0,false)}
 tl=next;source=bytes;fileName=name;
 fromMemory=!!record;recordToken=record?.token||'';savedOffset=tl.offset;
 $('name').textContent=name;$('name').title=name;
 following=true;render();layout();hint('已加载。点击行尾“对齐”即可校准。');
}
const makeToken=()=>crypto.randomUUID();
async function rememberCurrent(){
 if(!restoreAllowed()||!source)return;
 const ident=meta,bytes=source,name=fileName,encoding=$('encoding').value,ref=tl;
 const token=makeToken();recordToken=token;memo('保存中');
 try{
  const data=await C.pack(bytes);
  if(token!==recordToken)return;
  const record={name,encoding,token,tag:ident.tag,data,offset:ref.offset};
  savedOffset=ref.offset;
  const res=await send('store',{group:ident.group,tag:ident.tag,items:[record]});
  if(token!==recordToken)return;
  memo(res.disabled?'记忆已关':res.saved?'已记住':'仅本次');
  if(res.saved)persistOffset();
 }catch{if(token===recordToken)memo('本地保存失败')}
}
function persistOffset(){
 if(!recordToken||savedOffset===tl.offset||!restoreAllowed())return;
 savedOffset=tl.offset;
 send('offset',{group:meta.group,tag:meta.tag,token:recordToken,offset:savedOffset}).catch(()=>memo('偏移未保存'));
}
async function restore(){
 const id=job;
 try{
  if(restoreAllowed()){
   const r=await send('restore',{group:meta.group,tag:meta.tag});
   if(id!==job)return;
   if(r.disabled)memo('记忆已关');
   if(r.data){
    const bytes=await C.unpack(r.data);if(id!==job)return;
    $('encoding').value=r.encoding||'auto';
    install(bytes,r.name,false,r);memo('已恢复');hint('已恢复这部影片的字幕和手动偏移。');return;
   }
  }
  if(entries.length&&packGroup===meta.group){
   const i=C.match(entries,meta);
   if(i>=0){await choose(i,id);return}
   hint('未找到唯一匹配，请在列表中选本集字幕。');
  }
 }catch{if(id===job)hint('无法恢复上次字幕，请重新导入。')}
}
async function rememberSeason(files,serial,encoding){
 if(!extension||!serial.episode||!serial.group)return;
 const list=[],counts=new Map(),possible=[];
 for(const file of files){
  const e=C.episode(file.name);
  if(!e.episode||(e.season&&serial.season&&e.season!==serial.season))continue;
  const tag=C.tag({season:e.season||serial.season,episode:e.episode});
  possible.push({file,tag});counts.set(tag,(counts.get(tag)||0)+1);
 }
 let cost=0,raw=0;
 for(const {file,tag} of possible){
  if(tag===serial.tag||counts.get(tag)!==1)continue;
  if(cost>=6500000||list.length>=99||raw>35000000)break;
  try{
   const bytes=await file.read();raw+=bytes.length;
   if(bytes.length>F.maxBytes)continue;
   const data=await C.pack(bytes);cost+=data.length;
   if(cost<=6500000)list.push({tag,encoding,name:file.name,token:makeToken(),data,offset:0});
  }catch{}
 }
 if(!list.length)return;
 try{
  const res=await send('store',{group:serial.group,tag:serial.tag,items:list});
  if(meta.key===serial.key&&res.count)memo('已记住 · 另存 '+res.count+' 集');
 }catch{if(meta.key===serial.key)hint('整季记忆空间不足，当前字幕仍可使用。')}
}
async function choose(i,id){
 const ent=entries[i];if(!ent)return;
 const data=await ent.read();if(id!==job)return;
 install(data,ent.name);
 $('archive').selectedIndex=i+1;
 rememberCurrent();
}
async function loadFiles(files){
 if(!files.length)return;
 const id=++job;netJob++;
 try{
  const batch=[];
  for(const file of files.slice(0,150)){
   if(file.size>F.maxBytes)throw Error('单文件超过 12 MB，请拆分');
   if(/\.zip$/i.test(file.name)){
    const bytes=new Uint8Array(await file.arrayBuffer());if(id!==job)return;
    batch.push(...F.zipEntries(bytes));
   }else if(F.validName(file.name)){
    batch.push({name:file.name,read:async()=>new Uint8Array(await file.arrayBuffer())});
   }
  }
  if(!batch.length)throw Error('请选择 SRT、VTT、ASS、SSA 或 ZIP');
  entries=batch;packGroup=meta.group;
  const picker=$('archive');picker.hidden=batch.length<2;
  picker.replaceChildren(el('option','','选择本集字幕…'),...batch.map(x=>el('option','',x.name)));
  picker.selectedIndex=0;
  const i=batch.length===1?0:C.match(batch,meta);
  if(i>=0)await choose(i,id);
  else hint('未识别到唯一匹配，请选择本集字幕。');
  if(batch.length>1&&id===job)rememberSeason(batch,meta,$('encoding').value);
 }catch(e){if(id===job)hint('加载失败 · '+e.message)}
}
$('archive').onchange=async()=>{
 const i=$('archive').selectedIndex-1;if(i<0)return;
 try{await choose(i,++job)}catch(e){hint(e.message)}
};
$('videoList').onchange=()=>{
 const value=$('videoList').value;
 pinned=value==='auto'?null:videos[Number(value)]||null;scan();
};
$('encoding').onchange=()=>{if(source)try{install(source,fileName,true);rememberCurrent()}catch(e){hint(e.message)}};
action('open',()=>$('file').click());
$('file').onchange=()=>{loadFiles(Array.from($('file').files));$('file').value=''};
panel.ondragover=e=>{e.preventDefault();e.stopPropagation()};
panel.ondrop=e=>{e.preventDefault();e.stopPropagation();loadFiles(Array.from(e.dataTransfer.files))};
action('cc',()=>setOpen(true));action('close',()=>setOpen(false));
action('eye',()=>{
 visible=!visible;
 $('eye').setAttribute('aria-pressed',String(!visible));
 $('eye').setAttribute('aria-label',visible?'隐藏字幕':'显示字幕');
 tip($('eye'),visible?'隐藏画面中的字幕，计时继续。':'重新显示画面中的字幕。');
 layout();
});
function expanded(){
 $('settings').setAttribute('aria-expanded',String(!$('prefs').hidden));
 $('searchOnline').setAttribute('aria-expanded',String(!$('online').hidden));
}
action('settings',()=>{$('prefs').hidden=!$('prefs').hidden;$('online').hidden=true;expanded()});
function settings(){
 if(!extension){hint('离线演示不支持保存密钥。请在扩展中打开设置。');return}
 send('options').catch(e=>hint(e.message));
}
action('options',settings);action('apiSettings',settings);
action('searchOnline',()=>{
 $('online').hidden=!$('online').hidden;$('prefs').hidden=true;expanded();
 if(sourceName()!=='link'&&!$('title').value)$('title').value=[meta.name,meta.tag].filter(Boolean).join(' ');
 $('title').focus();
});
function web(){
 const term=$('title').value.trim();if(!term||/^https?:/i.test(term))return;
 if(sourceName()==='link')return;
 const domain=['open','free'].includes(sourceName())?'opensubtitles.com':sourceName()==='subdl'?'subdl.com':'';
 const url=domain?'https://www.google.com/search?q='+encodeURIComponent('site:'+domain+' '+term+' 中文字幕'):'https://assrt.net/sub/?searchword='+encodeURIComponent(term);
 window.open(url,'_blank','noopener,noreferrer');
}
action('webSearch',web);
$('site').onchange=()=>{
 netJob++;$('results').replaceChildren();
 const p=sourceName();
 $('freeRow').hidden=p!=='free';$('languageRow').hidden=p!=='subdl';$('webSearch').hidden=p==='link';
 $('title').placeholder=p==='link'?'粘贴 https://… 字幕文件直链':'片名或 IMDb 编号，剧集加 S01E01';
 if(p==='link')$('title').value='';
 else if(!$('title').value||/^https?:/i.test($('title').value))$('title').value=[meta.name,meta.tag].filter(Boolean).join(' ');
 if(p==='link'||p==='free'){
   $('goSearch').textContent=p==='link'?'载入直链':'站内搜索';
   $('resultStatus').textContent=p==='link'?'仅公开 HTTPS 直链，需支持跨域。不要粘贴登录地址或带个人密钥的链接。':'通过 Cinemeta 和 OpenSubtitles v3 搜索。默认只列出中文。';
   return;
 }
 $('goSearch').textContent=sourceName()==='open'?'打开网页':'站内搜索';
 $('resultStatus').textContent=sourceName()==='open'?'通过 Google 限定网站搜索，下载后拖入字幕面板。':'使用个人密钥搜索。明确标记为机翻的结果会被过滤。';
};
function results(list,p,prev=null){
 const box=$('results');box.replaceChildren();
 $('resultStatus').textContent=list.length?list.length+' 项 · 请核对季集和字幕来源':'没有匹配结果，可尝试英文片名、显示全部语言或改用网页搜索。';
 if(prev){
  const back=el('button','flat accent','‹ 返回搜索结果');
  back.onclick=()=>{netJob++;results(prev,p)};box.append(back);
 }
 for(const item of list){
  const b=el('button','',item.name||'字幕');
  b.append(el('small','',[item.label,item.imdb?'查找字幕':item.id?'查看并载入':'直接载入'].filter(Boolean).join(' · ')));
  b.onclick=()=>online(p,item.imdb?'search':item.id?'detail':'download',item,list);box.append(b);
 }
}
async function online(provider,op,item={},prev){
 const status=$('resultStatus'),id=++netJob;
 if(!extension){status.textContent='请在 Chrome 扩展内使用直载。';return}
 try{
  status.textContent=op==='search'?'正在搜索…':'正在读取字幕…';
  const r=await send(op,{provider,imdb:item.imdb,term:op==='search'?(item.term||$('title').value.trim()):undefined,
   lang:provider==='free'?($('allLang').checked?'all':'zh'):$('language').value.trim(),id:item.id,link:item.link});
  if(id!==netJob)return;
  if(op==='detail'&&r.list?.length===1)return online(provider,'download',r.list[0]);
  if(r.list){results(r.list,provider,prev);return}
  if(r.data){
   const bytes=C.decode(r.data);
   const base=(item.filename||item.name||'subtitle').split(/[\\/]/).pop();
   const name=bytes[0]===80&&bytes[1]===75?base.replace(/\.zip$/i,'')+'.zip':F.validName(base)?base:base+'.srt';
   $('online').hidden=true;expanded();status.textContent='已获取字幕。';
   await loadFiles([new File([bytes],name)]);
  }
 }catch(e){if(id===netJob)status.textContent=e.message}
}
action('goSearch',()=>{
 if(sourceName()==='link'){
  const link=$('title').value.trim();
  if(!/^https:\/\//i.test(link)){$('resultStatus').textContent='请输入完整 HTTPS 地址。';return}
  online('link','download',{link,filename:link.split(/[?#]/)[0].split('/').pop()});return;
 }
 if(/^https?:/i.test($('title').value.trim())){$('resultStatus').textContent='请先切换为粘贴字幕直链。';return}
 if(sourceName()==='open'){web();return}
 $('results').replaceChildren();online(sourceName(),'search');
});
action('save',()=>{
 const a=document.createElement('a');
 const url=URL.createObjectURL(new Blob(['\ufeff',F.exportSrt(tl.rows)],{type:'text/plain;charset=utf-8'}));
 a.href=url;a.download=fileName.split(/[\\/]/).pop().replace(/\.[^.]+$/,'')+'.sync.srt';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);hint('已导出纯文本 SRT。负时间已裁剪，原文件未改动。');
});
action('follow',()=>{if(following)follow(false);else follow(true)});
action('undo',()=>{tl.undo();syncUI('已撤销上次时间调整')});action('reset',()=>shift(0));
action('back',()=>seek(now()-3000,true));
action('pause',()=>{if(video?.paused)video.play()?.catch(()=>hint('请使用播放器继续播放'));else video?.pause();update()});
$('diff').onchange=()=>{const n=$('diff').valueAsNumber;if(Number.isFinite(n))shift(n*1000);syncUI()};
$('query').oninput=()=>find();action('prev',()=>find(-1));action('next',()=>find(1));
for(const d of [-5,-1,-0.1,0.1,1,5]){
 const btn=el('button','', (d>0?'+':'')+d+'s');tip(btn,'把整份字幕'+(d<0?'提前 ':'延后 ')+Math.abs(d)+' 秒。可撤销。');btn.onclick=()=>shift(tl.offset+Math.round(d*1000));$('steps').append(btn);
}
function style(){
 const mode=$('idleMode').value;
 floatMode=['never','always'].includes(mode)?mode:'smart';hideFloat();
 $('px').textContent=$('size').value+' px';$('pct').textContent=$('bottom').value+'%';layout();
}
const keys=['size','bottom','color','idleMode'];
for(const key of keys)$(key).oninput=()=>{
 style();send('style',{value:Object.fromEntries(keys.map(k=>[k,$(k).value]))}).catch(()=>{});
};
send('style').then(({cinemaStyle})=>{
 for(const k of keys)if(cinemaStyle?.[k])$(k).value=cinemaStyle[k];style();
}).catch(()=>{});
$('grip').onpointerdown=e=>{
 e.target.setPointerCapture(e.pointerId);
 e.target.onpointermove=ev=>{
   panel.style.width=Math.min(innerWidth-24,Math.max(330,innerWidth-ev.clientX-12))+'px';layout();
 };
 e.target.onlostpointercapture=()=>{e.target.onpointermove=null};
};
function key(e){
 if(!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing||e.defaultPrevented)return;
 const target=e.target===host?root.activeElement:e.target;
 if(target&&(/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)||target.isContentEditable))return;
 const k=(e.key||'').toLowerCase();
 if(k!=='s'&&k!=='p')return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.repeat)return;
 if(k==='s')setOpen(panel.hidden);else toggleHold();
}
window.addEventListener('keydown',key,true);
for(const type of ['keydown','keyup','keypress'])root.addEventListener(type,e=>{
 if(!e.altKey&&!e.metaKey&&!e.ctrlKey&&/^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test(e.target.tagName))e.stopPropagation();
});
for(const type of ['pointerdown','mousedown','click','dblclick','wheel','drop'])root.addEventListener(type,e=>e.stopPropagation());
document.addEventListener('fullscreenchange',mount);
mount();scan();style();render();showTitle();restore();
if(autoStart)setOpen(false);
if(location.protocol==='file:' && globalThis.asbCinemaSample instanceof File)loadFiles([globalThis.asbCinemaSample]);
let tick=0;
setInterval(()=>{
 if(document.hidden)return;
 if(++tick%12===0){scan();checkTitle();if(!host.isConnected)mount()}
 update();if(tick%3===0)layout();
},50);
})();
