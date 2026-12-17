importScripts('cinema.js','vault.js','online.js','sites.js');
const store=chrome.storage.local;
store.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
const vault=new CinemaVault(store);
chrome.action.onClicked.addListener(async ({id:tabId})=>{
 try {
   await chrome.scripting.executeScript({target:{tabId},files:cinemaFiles});
   await chrome.action.setBadgeText({tabId,text:''});
   await chrome.action.setTitle({tabId,title:'打开或收起字幕面板'});
 }catch{
   await chrome.action.setBadgeText({tabId,text:'!'});
   await chrome.action.setTitle({tabId,title:'请在普通视频播放页使用，或刷新网页后重试'});
 }
});
async function handle(m,sender){
 if(sender.id!==chrome.runtime.id)throw Error('来源无效');
 switch(m.op){
 case 'options':await chrome.runtime.openOptionsPage();return {};
 case 'style':if(m.value)await store.set({cinemaStyle:m.value});return store.get('cinemaStyle');
 case 'status':case 'wipe':case 'restore':case 'store':case 'forget':case 'offset':
  if(sender.tab?.incognito&&m.op!=='wipe')return {disabled:true,enabled:false};
  return vault.perform(m);
 case 'search':case 'detail':case 'download':{
  const p=m.provider;
  if(p==='free'||p==='link')return CinemaOnline.keyfree(m);
  if(!Object.hasOwn(CinemaOnline.hosts,p))throw Error('未知字幕服务');
  const key=(await store.get('key_'+p))['key_'+p];
  if(!key||!await chrome.permissions.contains({origins:CinemaOnline.hosts[p]}))throw Error('请先点“设置密钥”授权所选字幕站并保存个人密钥。');
  return CinemaOnline.run(m,key);
 }
 default:throw Error('未知操作');
 }
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(m?.app!=='asbCinema')return;
 handle(m,sender).then(data=>reply({ok:true,data}),err=>reply({ok:false,error:err.message||'操作失败'}));
 return true;
});
