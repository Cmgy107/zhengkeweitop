(()=>{
 const endpoint='https://kewei-fan-wall.roundedchess8.chatgpt.site';
 const day=()=>bj(Date.now()).slice(0,10);
 const fmt=n=>n.toLocaleString('zh-CN');
 const get=(key,defaultValue)=>{try{return JSON.parse(localStorage.getItem(key))??defaultValue}catch{return defaultValue}};
 function put(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
 function visitor(){
  let key=get('kk-fan',null);
  if(!key){
   key=crypto.randomUUID();
   if(!put('kk-fan',key))throw Error('请允许本站保存浏览器数据后重试。');
  }
  return key;
 }
 async function request(path,data){
  const opts={cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)};
  if(data){opts.method='POST';opts.body=JSON.stringify({...data,key:visitor()})}
  let r,value;
  try{r=await fetch(endpoint+path,opts);value=await r.json()}
  catch{throw Error('暂时连不上应援站，请稍后重试。')}
  if(!r.ok)throw Error(value.error||'操作未成功，请稍后重试。');
  return value;
 }
 const buttons=[$('cheer'),$('boardCheer')];
 let busy=false, scoreVersion=0, noticeTimer, serverDay=day();
 function history(){
  const days=get('kk-heart',[]);
  return new Set(Array.isArray(days)?days.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)):[]);
 }
 function hearts(){
  const done=get('kk-counted','')===serverDay;
  for(const b of buttons){
   b.textContent=busy?'正在打卡…':done?'♥　今日已打卡':'♡　今日应援';
   b.disabled=busy||done;
  }
  $('days').textContent='你已为柯柯点亮 '+history().size+' 天';
 }
 function scores(s){
  serverDay=s.day;
  for(const node of document.querySelectorAll('[data-score]'))node.textContent=fmt(s[node.dataset.score]);
  $('scoreInfo').textContent='北京时间每日零点更新，同一浏览器每天打卡一次。';
  hearts();
 }
 async function refreshScores(){
  if(busy)return;
  const version=++scoreVersion;
  try{
   const s=await request('/stats');
   if(version===scoreVersion)scores(s);
  }catch(e){
   if(version!==scoreVersion)return;
   serverDay=day();hearts();
   $('scoreInfo').textContent='打卡数暂时无法更新，请稍后刷新。';
   for(const node of document.querySelectorAll('[data-score]'))node.textContent='—';
  }
 }
 function notify(text){
  const hint=$('cheerHint');
  hint.textContent=text;hint.hidden=false;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>hint.hidden=true,4200);
 }
 async function cheer(){
  if(busy)return;
  busy=true;scoreVersion++;hearts();
  try{
   const s=await request('/cheer',{});
   const days=history();days.add(s.day);
   const saved=put('kk-heart',[...days])&&put('kk-counted',s.day);
   scores(s);
   notify(!saved?'打卡已计入全站，本机记录保存失败。':
    (s.added?'已为柯柯点亮一颗心':'今天已经打过卡啦')+' · 今日全站 '+fmt(s.today)+' 次');
  }catch(e){notify(e.message)}
  finally{busy=false;hearts()}
 }
 buttons.forEach(b=>b.onclick=cheer);
 window.addEventListener('storage',hearts);
 hearts();refreshScores();
 setInterval(()=>{if(!document.hidden)refreshScores()},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshScores()});

 let cursor=null,loadVersion=0,nonce=null;
 const notes=$('notes'),wallHint=$('wallHint'),more=$('moreNotes'),words=$('words'),nickname=$('signature');
 const toggle=$('writeToggle');
 function expand(open){
  toggle.setAttribute('aria-expanded',String(open));
  toggle.firstChild.textContent=open?'收起输入框':'写给柯柯';
 }
 toggle.onclick=()=>expand(toggle.getAttribute('aria-expanded')!=='true');
 function mine(){const ids=get('kk-published',[]);return Array.isArray(ids)?ids:[]}
 function drawNote(note,prepend=false){
  const card=document.createElement('article');
  const row=el(card,'div','');row.className='noteTop';
  el(row,'b',note.nickname);
  const time=el(row,'time',bj(note.created).slice(0,16).replaceAll('-','.'));
  time.dateTime=new Date(note.created).toISOString();
  if(mine().includes(note.id)){
   const del=el(row,'button','撤回');
   del.onclick=async()=>{
    if(!confirm('确定撤回这条公开留言吗？'))return;
    del.disabled=true;
    try{
     await request('/remove',{id:note.id});
     put('kk-published',mine().filter(n=>n!==note.id));card.remove();
     if(!notes.childElementCount)loadNotes();
     notify('留言已撤回');
    }catch(e){notify(e.message);del.disabled=false}
   };
  }
  el(card,'p',note.body);
  if(prepend)notes.prepend(card);else notes.append(card);
 }
 async function loadNotes(append=false){
  const version=++loadVersion;
  more.disabled=true;$('refreshNotes').disabled=true;
  wallHint.textContent='正在读取留言…';
  try{
   const page=await request('/messages'+(append?'?before='+cursor:''));
   if(version!==loadVersion)return;
   if(!append)notes.replaceChildren();
   for(const item of page.items)drawNote(item);
   cursor=page.items.at(-1)?.id;
   more.hidden=!page.more;
   wallHint.textContent=notes.childElementCount?'':'还没有留言。写下第一句想对柯柯说的话吧。';
  }catch(e){if(version===loadVersion)wallHint.textContent=e.message}
  finally{if(version===loadVersion){more.disabled=false;$('refreshNotes').disabled=false}}
 }
 $('refreshNotes').onclick=()=>{refreshScores();loadNotes()};
 more.onclick=()=>loadNotes(true);
 $('letter').oninput=()=>{
  nonce=null;$('wordCount').textContent=words.value.length+' / 200';$('postHint').textContent='';
 };
 $('letter').onsubmit=async event=>{
  event.preventDefault();
  const send=$('postNote'),hint=$('postHint');
  if(send.disabled)return;
  if(!words.value.trim()){hint.textContent='请先写下留言。';words.focus();return}
  send.disabled=words.disabled=nickname.disabled=true;
  hint.textContent='正在发布…';
  try{
   nonce??=crypto.randomUUID();
   const note=await request('/messages',{nonce,body:words.value,nickname:nickname.value});
   const saved=put('kk-published',[...new Set([...mine(),note.id])]);
   words.value='';$('letter').oninput();
   hint.textContent=saved?'留言已发布。':'已发布，本机未能保留撤回记录。';
   if(toggle.offsetWidth){expand(false);notify(hint.textContent);toggle.focus()}
   wallHint.textContent='';
   drawNote(note,true);
   loadNotes();
  }catch(e){hint.textContent=e.message}
  finally{send.disabled=words.disabled=nickname.disabled=false}
 };
 window.addEventListener('hashchange',()=>{
  if(location.hash==='#board'){refreshScores();loadNotes()}
 });
 if(location.hash==='#board')loadNotes();
})();
