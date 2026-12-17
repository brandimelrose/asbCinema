import test from 'node:test';
import assert from 'node:assert/strict';
import '../progress.js';
const {PlaybackClock,stamp,sample}=globalThis.asbProgress;
test('标准计时、小时、毫秒、进度百分比和剩余时间',()=>{
 assert.equal(stamp('00:21').ms,21000);assert.equal(stamp('1:23:45.123').ms,5025123);
 assert.equal(stamp('13:07 / 53:59').ms,787000);
 for(const s of ['-11:14','0.661370669959864','52','99:99','1:02 remaining','00:22%'])assert.equal(stamp(s),null);
});
test('播放时等进度条推进后确认修正，暂停期间不漂移',()=>{
 const c=new PlaybackClock();
 c.observe(92050,stamp('00:32'),0,false,false);
 c.observe(92450,stamp('00:32'),400,false,false);assert.equal(c.correction,0);
 c.observe(93050,stamp('00:33'),1000,false,false);assert.equal(c.correction,-60000);
 for(let n=1;n<60;n++)c.observe(93050,stamp('00:33'),1000+n*1000,true,false);
 assert.equal(c.correction,-60000);
});
test('正常整秒读数保留媒体的小数，不强行吸附到字幕',()=>{
 const c=new PlaybackClock();
 for(let n=10;n<60;n++){
   c.observe(n*1000+841,stamp('00:'+String(n).padStart(2,'0')),1000*n,false,false);
   assert.equal(c.correction,0);
 }
});
test('拖动时旧读数和冻结的进度控件不会把字幕拉回旧位置',()=>{
 const c=new PlaybackClock();
 c.observe(79200,stamp('00:19'),0,true,false);
 c.afterSeek(400);c.observe(95000,stamp('00:19'),500,true,true);
 c.observe(95000,stamp('00:19'),1300,true,false);
 c.observe(95000,stamp('00:19'),1800,true,false);assert.equal(c.correction,-60000);
 c.observe(95200,stamp('00:35'),2050,false,false);assert.equal(c.mode,'bar');
});
test('YouTube 优先使用合法的秒数，拒绝把音量和百分比解释为时间',()=>{
 let data={'aria-label':'Seek slider','aria-valuenow':'97','aria-valuemax':'220'};
 const player={querySelectorAll:()=>[{getAttribute:n=>data[n]??null}],querySelector:()=>null};
 const v={closest:sel=>sel.includes('movie_player')?player:null,duration:220};
 assert.equal(sample(v).ms,97000);
 data['aria-label']='Volume';assert.equal(sample(v),null);
 data['aria-label']='Seek';data['aria-valuemax']='100';assert.equal(sample(v),null);
});
