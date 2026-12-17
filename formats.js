// asbCinema · AGPL-3.0-or-later
(()=>{
const maxBytes=12*1024*1024;
const validName=n=>/\.(srt|vtt|ass|ssa)$/i.test(n);
function decode(bytes,encoding='auto'){
  if(encoding!=='auto')return new TextDecoder(encoding).decode(bytes);
  if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes);
  if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes);
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  catch{return new TextDecoder('gb18030').decode(bytes)}
}
function ms(s) {
  const m=/^(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/.exec(s.trim());
  if(!m||+m[3]>59||+m[2]>59)return NaN;
  return ((+(m[1]||0)*60 + +m[2])*60 + +m[3])*1000 + +m[4].padEnd(3,'0');
}
function stamp(t){
  const x=Math.abs(Math.round(t)), p=n=>String(n).padStart(2,'0');
  return (t<0?'-':'')+p(Math.floor(x/3600000))+':'+p(Math.floor(x/60000)%60)+':'+p(Math.floor(x/1000)%60)+'.'+String(x%1000).padStart(3,'0');
}
function parse(raw) {
  const lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
  const cues=[];
  function add(a,b,txt){
    const originalStart=ms(a), originalEnd=ms(b);
    const text=txt.replace(/\{\\[^}]*\}/g,'').replace(/<br\s*\/?>/gi,'\n')
      .replace(/<\/?(?:b|i|u|s|font|c|v|lang|ruby|rt)(?:[ .][^>]*)?>|<[\d:.]+>/gi,'')
      .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
    if(text && originalStart<originalEnd)cues.push({originalStart,originalEnd,text});
  }
  if(lines.some(l=>/^\s*\[Events\]/i.test(l))){
    let events=false, start=1,end=2,body=9;
    for(let line of lines){
      line=line.trim();
      if(line.startsWith('['))events=/^\[Events\]/i.test(line);
      if(!events)continue;
      if(/^Format:/i.test(line)){
        const fields=line.slice(7).toLowerCase().split(',').map(x=>x.trim());
        start=fields.indexOf('start');end=fields.indexOf('end');body=fields.indexOf('text');
      }
      if(/^Dialogue:/i.test(line)&&Math.min(start,end,body)>=0){
        const a=line.slice(9).split(',');
        if(a.length>body) add(a[start],a[end],a.slice(body).join(',').replace(/\\[nN]/g,'\n').replace(/\\h/g,' '));
      }
    }
  }else{
    const timing=/^\s*([\d:.,]+)\s*-->\s*([\d:.,]+)/;
    for(let i=0;i<lines.length;i++){
      const match=lines[i].match(timing);
      if(!match)continue;
      const block=[];
      while(i+1<lines.length&&lines[i+1].trim()&&!timing.test(lines[i+1])){
        if(/^\d+$/.test(lines[i+1])&&timing.test(lines[i+2]||''))break;
        block.push(lines[++i]);
      }
      add(match[1],match[2],block.join('\n'));
    }
  }
  if(!cues.length)throw Error('未找到可读对白，请检查字幕格式或编码');
  if(cues.length>30000)throw Error('最多支持 30000 句，请按集拆分');
  return cues;
}
function exportSrt(rows){
  return rows.filter(r=>r.end>0).map((r,i)=>[i+1,
    stamp(Math.max(0,r.start)).replace('.',',')+' --> '+stamp(r.end).replace('.',','), r.text,''].join('\r\n')).join('\r\n');
}
// Only read a selected entry. No disk extraction, encrypted files and ZIP64 excluded.
function zipEntries(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
  let e=bytes.length-22;
  while(e>=Math.max(0,bytes.length-65557)&&u32(e)!==0x06054b50)e--;
  if(e<Math.max(0,bytes.length-65557)||u16(e+10)>3000)throw Error('无法读取 ZIP，请先解压');
  const list=[];
  let p=u32(e+16);
  for(let i=0;i<u16(e+10);i++){
    if(u32(p)!==0x02014b50)throw Error('ZIP 目录错误');
    const nl=u16(p+28),method=u16(p+10),len=u32(p+20),size=u32(p+24),at=u32(p+42);
    const name=decode(bytes.subarray(p+46,p+46+nl));
    if(validName(name)&&!name.includes('__MACOSX')&&!(u16(p+8)&1)&&[0,8].includes(method)&&size<=maxBytes){
      const crc=u32(p+16);
      list.push({name,async read(){
        if(u32(at)!==0x04034b50)throw Error('ZIP 内容错误');
        const start=at+30+u16(at+26)+u16(at+28);
        if(start+len>bytes.length)throw Error('压缩包不完整');
        const part=bytes.subarray(start,start+len);
        let out=part;
        if(method===8){
          const reader=new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
          out=new Uint8Array(size);let pos=0;
          while(true){
            const {done,value}=await reader.read();if(done)break;
            if(pos+value.length>size){await reader.cancel();throw Error('解压长度异常')}
            out.set(value,pos);pos+=value.length;
          }
          if(pos!==size)throw Error('解压不完整');
        }
        let sum=-1;
        for(const b of out){sum^=b;for(let j=0;j<8;j++)sum=(sum>>>1)^((sum&1)?0xedb88320:0)}
        if(out.length!==size||(~sum>>>0)!==crc)throw Error('字幕校验失败');
        return out;
      }});
    }
    p+=46+nl+u16(p+30)+u16(p+32);
  }
  if(!list.length)throw Error('ZIP 中没有支持的未加密字幕');
  return list;
}
globalThis.asbFormats={decode,parse,stamp,exportSrt,validName,zipEntries,maxBytes};
})();
