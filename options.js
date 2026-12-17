const $=id=>document.getElementById(id),store=chrome.storage.local;
const msg=t=>$('msg').textContent=t;
const make=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
async function refresh(){
 const r=await chrome.runtime.sendMessage({app:'asbCinema',op:'status'});
 $('count').textContent='已记住 '+(r.data.count||0)+' 份字幕';
 $('remember').checked=!!r.data.enabled;
}
$('remember').onchange=async()=>{await store.set({remember:$('remember').checked});msg('记忆设置已保存。')};
$('wipe').onclick=async()=>{
 if(!confirm('清空这台电脑上所有影片的字幕记忆？原始文件不受影响。'))return;
 const r=await chrome.runtime.sendMessage({app:'asbCinema',op:'wipe'});
 await refresh();msg(r.ok?'已清空字幕记忆。':r.error);
};
async function init(){
 await refresh();
 const free={origins:CinemaOnline.hosts.free};
 $('cors').checked=await chrome.permissions.contains(free);
 $('cors').onchange=async()=>{
   if($('cors').checked)await chrome.permissions.request(free);
   else await chrome.permissions.remove(free);
   $('cors').checked=await chrome.permissions.contains(free);
   msg('已更新公开接口的站点权限。');
 };
 const registered=await chrome.scripting.getRegisteredContentScripts();
 for(const [key,title,matches] of cinemaSites){
   const label=make('label'),box=make('input'),id='cinema-'+key;
   const origins=matches.map(s=>new URL(s).origin+'/*').filter((v,i,a)=>a.indexOf(v)===i);
   box.type='checkbox';box.checked=registered.some(x=>x.id===id)&&await chrome.permissions.contains({origins});
   label.append(box,title);$('sites').append(label);
   box.onchange=async()=>{
    box.disabled=true;
    try{
      if(box.checked){
        if(!await chrome.permissions.request({origins}))throw Error('未授权，仍可点击扩展图标启动。');
        const rec={id,matches,js:['auto.js',...cinemaFiles],persistAcrossSessions:true,runAt:'document_idle'};
        if((await chrome.scripting.getRegisteredContentScripts({ids:[id]})).length)await chrome.scripting.updateContentScripts([rec]);
        else await chrome.scripting.registerContentScripts([rec]);
      }else{
        await chrome.scripting.unregisterContentScripts({ids:[id]});
        await chrome.permissions.remove({origins});
      }
      msg('已更新，请刷新播放页面。');
    }catch(e){box.checked=!box.checked;msg(e.message)}finally{box.disabled=false}
   };
 }
 for(const [id,name,url] of [['assrt','射手网（伪）','https://assrt.net/usercp.php'],['subdl','SubDL','https://subdl.com/panel/api']]){
   const label=make('label'),link=make('a','获取个人密钥 ↗'),line=make('div'),input=make('input'),save=make('button','授权并保存'),drop=make('button','移除');
   const origins=CinemaOnline.hosts[id],key='key_'+id;
   link.href=url;link.target='_blank';link.rel='noreferrer';label.append(name+'　',link);
   line.className='line';input.type='password';input.autocomplete='off';input.setAttribute('aria-label',name+' 密钥');save.className='save';
   const status=async()=>{input.placeholder=(await store.get(key))[key]?'已保存，可输入新密钥替换':'粘贴个人密钥'};
   await status();line.append(input,save,drop);$('providers').append(label,line);
   save.onclick=async()=>{
    try{
     const val=input.value.trim();
     if(!val&&input.placeholder.startsWith('粘贴'))return msg('请先填写密钥。');
     if(val&&(!/^[!-~]{6,256}$/.test(val)||id==='assrt'&&!/^[a-z0-9]{32}$/i.test(val)))return msg('密钥格式不正确。');
     if(!await chrome.permissions.request({origins}))return msg('未授权，未更改密钥。');
     if(val)await store.set({[key]:val});input.value='';await status();msg('已保存。返回播放页即可搜索。');
    }catch(e){msg(e.message)}
   };
   drop.onclick=async()=>{await store.remove(key);await chrome.permissions.remove({origins});input.value='';await status();msg('已移除密钥和站点权限。')};
 }
}
init().catch(e=>msg(e.message));
