// asbCinema · local-only, compressed subtitle archive. AGPL-3.0-or-later.
(()=>{
const limit=8*1024*1024;
const keyFor=k=>'cinema.file.'+k;
const infoKey='cinema.index';
class Vault {
 constructor(store){this.store=store;this.busy=Promise.resolve()}
 perform(req){
  const op=this.busy.then(()=>this.run(req));this.busy=op.catch(()=>{});return op;
 }
 async run({op,group,tag='',items,offset,token}){
  const obj=await this.store.get([infoKey,'remember']);
  const idx=obj[infoKey]||{},enabled=obj.remember!==false;
  if(op==='status')return {enabled,count:Object.keys(idx).length};
  if(op==='wipe'){
   await this.store.remove(Object.keys(idx));await this.store.remove(infoKey);return {};
  }
  if(!group||group.length>550)return {};
  const key=keyFor(group+'|'+tag);
  if(op==='forget'){
   const keys=Object.keys(idx).filter(k=>idx[k].group===group);
   await this.store.remove(keys);for(const k of keys)delete idx[k];
   await this.store.set({[infoKey]:idx});return {};
  }
  if(!enabled)return {disabled:true};
  if(op==='restore'){
   if(!idx[key])return {};
   const data=(await this.store.get(key))[key];
   if(!data)return {};
   idx[key].time=Date.now();await this.store.set({[infoKey]:idx});
   return {...idx[key],data};
  }
  if(op==='offset'){
   if(idx[key]&&idx[key].token===token&&Number.isSafeInteger(offset)){
    idx[key].offset=offset;await this.store.set({[infoKey]:idx});
   }
   return {};
  }
  if(op!=='store'||!Array.isArray(items))return {};
  const changed={},old=Object.keys(idx);
  for(const row of items.slice(0,100)){
   const k=keyFor(group+'|'+row.tag);
   if(typeof row.data!=='string'||!row.data||row.data.length>limit||!row.token)continue;
   if(k!==key&&idx[k])continue;
   changed[k]=row.data;
   idx[k]={group,name:String(row.name).slice(-250),encoding:row.encoding,offset:row.offset||0,
       bytes:row.data.length+2048,token:row.token,time:Date.now()};
  }
  let used=Object.values(idx).reduce((n,m)=>n+m.bytes,0);
  const purge=[];
  for(const k of Object.keys(idx).sort((a,b)=>idx[a].time-idx[b].time)){
   if(used<=limit&&Object.keys(idx).length<=150)break;
   if(k===key)continue;
   used-=idx[k].bytes;delete idx[k];delete changed[k];if(old.includes(k))purge.push(k);
  }
  if(purge.length)await this.store.remove(purge);
  await this.store.set({...changed,[infoKey]:idx});
  return {saved:!!changed[key],count:Object.keys(changed).length};
 }
}
globalThis.CinemaVault=Vault;
})();
