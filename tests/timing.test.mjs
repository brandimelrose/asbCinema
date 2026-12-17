import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../formats.js';
import '../timing.js';
const F=globalThis.asbFormats,{Timeline}=globalThis.asbTime;
const sample='1\n00:00:02,000 --> 00:00:04,000\n码头见\n\n2\n00:00:05,000 --> 00:00:07,000\n再见！';
const movie=()=>new Timeline(F.parse(sample));
test('首次对齐、广告后再对齐、负偏移、撤销和归零',()=>{
 const t=movie();t.align(0,5000);assert.equal(t.offset,3000);
 t.align(1,68000);assert.equal(t.offset,63000);assert.equal(t.rows[0].start,65000);
 t.align(1,68000);t.undo();assert.equal(t.offset,3000);
 t.align(0,500);assert.equal(t.offset,-1500);t.set(0);assert.equal(t.rows[0].start,2000);
});
test('重叠、相同起点和结束边界',()=>{
 const t=new Timeline([{originalStart:0,originalEnd:25000},{originalStart:300,originalEnd:350},{originalStart:300,originalEnd:700}]);
 assert.equal(t.at(299).length,1);assert.equal(t.at(300).length,3);assert.equal(t.at(350).length,2);assert.equal(t.at(700).length,1);assert.equal(t.at(25000).length,0);
});
test('ASS、SSA 文本和逗号',()=>{
 let cue=F.parse('[Events]\nFormat: Start, End, Text\nDialogue: 0:01:00.45,0:01:02.00,{\\i1}走吧\\NGo, now')[0];
 assert.equal(cue.originalStart,60450);assert.equal(cue.text,'走吧\nGo, now');
});
test('VTT 解析、样式、时间和换行',()=>{
 const c=F.parse('WEBVTT\r\n\r\n00:04.022 --> 00:05.900 align:left\r\n<b>Hello</b>\r\n你好')[0];
 assert.equal(c.originalStart,4022);assert.equal(c.text,'Hello\n你好');
});
test('搜索 3000 行、重复匹配和随机回退',()=>{
 const t=new Timeline(Array.from({length:3000},(_,i)=>({text:'AB'+i,originalStart:i*3000,originalEnd:i*3000+1500})));
 assert.equal(t.find('ab2').length,1111);t.align(2110,100000);
 assert.equal(t.at(100001)[0].index,2110);assert.equal(t.at(97001)[0].index,2109);
 assert.equal(t.near(99900),2109);
});
test('导出、去除负时间、重新读取',()=>{
 const t=movie();t.set(-3500);const file=F.exportSrt(t.rows);assert.equal(F.parse(file)[0].originalStart,0);assert.equal(F.parse(file)[1].originalStart,1500);
 t.set(-4500);assert.equal(F.parse(F.exportSrt(t.rows)).length,1);
});
test('GB18030 与 Big5',()=>{
 assert.equal(F.decode(new Uint8Array([0xd6,0xd0,0xce,0xc4])),'中文');
 assert.equal(F.decode(new Uint8Array([0xa4,0xa4,0xa4,0xe5]),'big5'),'中文');
});
test('压缩、未压缩和多文件 ZIP',async()=>{
 const entries=F.zipEntries(fs.readFileSync(new URL('sample.zip',import.meta.url)));
 assert.equal(entries.length,2);
 for(const e of entries)assert.equal(F.parse(F.decode(await e.read())).length,6);
});
test('异常数据',()=>{
 assert.throws(()=>F.zipEntries(new Uint8Array(20)));
 assert.throws(()=>F.parse('无字幕'));
 assert.throws(()=>F.parse('00:00:06.123 --> 00:00:01.123\n倒序'));
});
test('与逐行核对一致，包括负偏移和乱序输入',()=>{
 const t=new Timeline(Array.from({length:1000},(_,i)=>({originalStart:i*11,originalEnd:i*11+1+(i*17)%126})).reverse());
 for(const dx of [-234,100,0]){
  t.set(dx);for(let n=0;n<11200;n+=29)assert.deepEqual(t.at(n),t.rows.filter(s=>s.start<=n&&n<s.end));
 }
});
