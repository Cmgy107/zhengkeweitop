const $=id=>document.getElementById(id),uid='161808474',base=location.hostname==='127.0.0.1'&&location.search==='?local'?'/api/':'https://pocketapi.48.cn/',live='live/api/v1/live/';
function el(p,t,s){const e=document.createElement(t);e.textContent=s;p.append(e);return e}
const bj=t=>new Date(Number(t)+28800000).toISOString().slice(0,19).replace('T',' ');
async function api(path,data){
 const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',signal:AbortSignal.timeout(15000)});
 const a=await r.json();if(!r.ok||!a.success)throw Error('暂时无法连接口袋48');return a.content
}
function preview(img,key,ext='jpg'){
 img.loading='lazy';img.decoding='async';
 img.onerror=()=>{img.onerror=null;img.src='assets/'+key+'.'+ext};
 img.src='assets/thumbs/'+key+'.webp'
}
for(const n of [2,1,3]){
 const b=el($('thumbs'),'button',''),img=el(b,'img','');
 const full='assets/hero-'+n+'.webp';
 preview(img,'hero-'+n,'webp');img.alt='形象照 '+$('thumbs').childElementCount;
 b.setAttribute('aria-pressed',full===$('mainPic').getAttribute('src'));
 b.onclick=()=>{
  if(b.getAttribute('aria-pressed')==='true')return;
  $('mainPic').src=full;
  for(const button of $('thumbs').children)button.setAttribute('aria-pressed',button===b)
 }
}
let rows=archive.slice(),filter=0,limit=8,on=null;
const covers={
 '1345542221127815168':'album/20261219-230343','1345194665088716800':'album/20261212-175154',
 '1345175464697466880':'album/20261020-220534','1343703654915182592':'album/20261107-170741',
 '1343012734154641408':'kk-5','1342602346615345152':'album/20260711-043056',
 '1341515348689358848':'album/20260830-221232','1341161400241557504':'kk-8',
 '1338652566721728512':'kk-10','1337861810838900736':'kk-13','1336450537752432640':'kk-14',
 '1334292929989906432':'kk-18','1332116126210789376':'kk-21'
};
let saved={},playing=null;
try{saved=JSON.parse(localStorage.getItem('kk-library')||'{}')||{}}catch{}
function storeLibrary(){
 try{localStorage.setItem('kk-library',JSON.stringify(saved))}catch{$('notice').textContent='浏览器无法保存，记录仅本次有效'}
}
$('month').onchange=()=>{limit=8;render()};
function render(){
 const q=$('search').value.trim().toLowerCase(),month=$('month').value;
 const months=[...new Set(rows.map(x=>x.date.slice(0,7)))];
 if($('month').options.length!==months.length+1){
  $('month').length=1;for(const m of months)$('month').add(new Option(m,m));$('month').value=month
 }
 const list=rows.filter(x=>[true,x.kind!==2,x.kind===2,saved[x.id]?.fav,saved[x.id]?.at>0][filter]&&x.date.startsWith(month)&&(x.date+' '+x.title).toLowerCase().includes(q));
 if(filter===4)list.sort((a,b)=>saved[b.id].when-saved[a.id].when);
 $('records').replaceChildren();
 for(const x of list.slice(0,limit)){
  const state=saved[x.id]||{},a=el($('records'),'article',''),b=el(a,'button',''),c=el(b,'div',''),pic=covers[x.id];
  b.className='tile';c.className='art';
  if(pic){const img=el(c,'img','');img.alt='';preview(img,pic)}
  else el(c,'i',x.kind===2?'FM 10.06':x.date.slice(5,10).replace('-','.'));
  el(c,'em',x.kind===2?'电台':'视频');el(c,'span',x.duration);el(c,'b','▶');
  if(state.at){const bar=el(c,'progress','');bar.max=state.total||state.at;bar.value=state.at}
  el(b,'strong',x.title);
  const theme=window.replayThemes?.[x.id];
  if(theme){
   const details=el(a,'details',''),summary=el(details,'summary','');
   details.className='theme';el(summary,'b','本场主题');el(summary,'span',theme)
  }
  el(a,'time',x.date.slice(0,16)+(state.at?' · 续播 '+Math.floor(state.at/60)+':'+String(state.at%60).padStart(2,'0'):''));
  b.onclick=()=>play(x);
  const fav=el(a,'button',state.fav?'♥':'♡');fav.className='fav';fav.title=state.fav?'取消收藏':'收藏';fav.setAttribute('aria-label',fav.title+' '+x.title);
  fav.onclick=()=>{state.fav=!state.fav;saved[x.id]=state;storeLibrary();render()}
 }
 if(!list.length)el($('records'),'p',filter===3?'没有符合条件的收藏。点封面右上角的心形收藏回放。':filter===4?'暂无符合条件的续播记录。':'没有匹配的回放，试试其他日期或标题。');
 $('more').hidden=limit>=list.length
}
$('search').oninput=()=>{limit=8;render()};$('more').onclick=()=>{limit+=12;render()};
[...$('chips').children].forEach((b,i)=>{
 b.setAttribute('aria-pressed',i===filter);
 b.onclick=()=>{filter=i;limit=8;for(const x of $('chips').children)x.setAttribute('aria-pressed',x===b);render()}
});
const mine=x=>String(x.userInfo?.userId)===uid&&x.userInfo?.starName==='郑柯炜';
async function check(){
 try{
  const a=await api(live+'getLiveList',{userId:uid,record:false,next:'0'});
  const x=a.liveList.find(v=>mine(v)&&Number(v.status)!==3);
  on=x?{id:String(x.liveId),title:x.title,now:true}:null;
  $('signal').textContent=x?'正在直播　'+x.title:'未在直播　·　最近回放 '+rows[0].date.slice(0,10)
 }catch{on=null;$('signal').textContent='直播状态暂不可用　·　最近回放 '+rows[0].date.slice(0,10)}
 $('signal').classList.toggle('online',!!on);
 $('watch').textContent=on?'观看直播':'播放最新回放'
}
async function syncedArchive(){
 const r=await fetch('https://raw.githubusercontent.com/Cmgy107/zhengkeweitop/main/archive.js',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error();
 const text=await r.text();
 if(!text.startsWith('const archive='))throw Error();
 const saved=JSON.parse(text.slice('const archive='.length));
 if(!saved.length)throw Error();
 const all=new Map([...saved,...rows].map(x=>[x.id,x]));
 rows=[...all.values()].sort((a,b)=>b.date.localeCompare(a.date));render()
}
async function refresh(){
 $('refresh').disabled=true;
 const synced=syncedArchive().then(()=>true,()=>false);
 $('notice').textContent='正在检查最新回放…';
 try{
  let next='0';const all=new Map(rows.map(x=>[x.id,x]));
  for(let i=0;i<10;i++){
   const a=await api(live+'getLiveList',{userId:uid,record:true,next});
   const hits=a.liveList.filter(mine);if(!hits.length)throw Error();
   const joined=hits.some(x=>all.has(String(x.liveId)));
   for(const x of hits){const id=String(x.liveId);all.set(id,{id,title:x.title||'未命名直播',kind:Number(x.liveType),date:bj(x.ctime),duration:x.duration||''})}
   if(joined||!a.next||String(a.next)===next)break;next=String(a.next)
  }
  await synced;for(const row of rows)if(!all.has(row.id))all.set(row.id,row);
  rows=[...all.values()].sort((a,b)=>b.date.localeCompare(a.date));render();
 $('notice').textContent='已收录 '+rows.length+' 场 · 北京时间'
 }catch{$('notice').textContent=(await synced?'已收录 ':'暂时无法更新，显示已有回放 · ')+rows.length+' 场 · 最近回放 '+rows[0].date.slice(0,16)}
 await check();$('refresh').disabled=false
}
$('watch').onclick=()=>play(on||rows[0]);$('refresh').onclick=refresh;
document.addEventListener('visibilitychange',()=>{if(!document.hidden){check();showNext()}});
render();refresh();setInterval(()=>{if(!document.hidden)check()},90000);
const player=$('player'),v=$('video'),box=$('lines');
let hls=null,ticket=0,comments=[],visible=[],active=-1;
function remember(done=false){
 if(!playing||!Number.isFinite(v.duration)||!v.duration||(!done&&v.currentTime<1))return;
 const item=saved[playing]||={};
 item.at=done||v.currentTime>=v.duration-1?0:Math.floor(v.currentTime);item.total=v.duration;item.when=Date.now();storeLibrary()
}
v.onpause=()=>remember();v.onended=()=>{remember(true);playing=null;render()};
window.addEventListener('pagehide',()=>remember());
function reset(){
 remember();playing=null;render();

 $('external').hidden=true;$('external').replaceChildren();
 ticket++;hls?.destroy();hls=null;v.onerror=v.onplaying=v.onloadedmetadata=null;v.pause();v.removeAttribute('src');v.load();
 comments=[];visible=[];active=-1;box.replaceChildren();$('overlay').textContent='';$('nick').value=''
}
$('close').onclick=()=>player.close();player.onclose=reset;
function sync(){
 let lo=0,hi=visible.length;
 while(lo<hi){const m=(lo+hi)>>1;if(visible[m].t<=v.currentTime)lo=m+1;else hi=m}
 const j=lo-1;
 if(active!==j){box.children[active]?.classList.remove('active');active=j;const b=box.children[j];if(b){b.classList.add('active');box.scrollTop+=b.getBoundingClientRect().top-box.getBoundingClientRect().top-box.clientHeight*.35}}
 $('overlay').textContent=visible.slice(Math.max(0,lo-3),lo).filter(x=>v.currentTime-x.t<5).map(x=>x.text).join('\n')
}
v.ontimeupdate=()=>{sync();if(playing&&Date.now()-(saved[playing]?.when||0)>5000)remember()};
function draw(){
 visible=comments.filter(x=>!$('nick').value.trim()||x.nick===$('nick').value.trim());active=-1;
 const f=document.createDocumentFragment();
 for(const c of visible){const b=el(f,'button','');el(b,'b',c.time.slice(0,8)+'　'+c.nick);b.append(c.text);b.onclick=()=>{v.currentTime=c.t;sync()}}
 box.replaceChildren(f);if(!visible.length)box.textContent='没有匹配的弹幕';sync()
}
$('nick').oninput=draw;
$('toggle').onclick=()=>{$('overlay').hidden=!$('overlay').hidden;$('toggle').textContent=$('overlay').hidden?'显示画面弹幕':'关闭画面弹幕'};
async function chat(url,id){
 try{
 if(!/^https:\/\/source\.48\.cn\/live\/lrc\/[\w./-]+\.lrc$/.test(url))throw Error();
 const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error();
 const lines=await r.text();if(ticket!==id)return;
 for(const line of new Set(lines.split(/\r?\n/))){
  const m=line.match(/^\[(\d+:\d+:\d+\.\d+)\]([^\t]+)\t(.*)/);if(m)comments.push({time:m[1],t:m[1].split(':').reduce((n,x)=>60*n+Number(x),0),nick:m[2].trim(),text:m[3]})
 }
 comments.sort((a,b)=>a.t-b.t);draw()
 }catch{if(ticket===id)box.textContent='此场暂无可读取的弹幕'}
}
async function play(x){
 reset();const id=ticket;player.showModal();$('title').textContent='郑柯炜　·　'+x.title;$('tip').textContent='正在连接口袋48…';box.textContent=x.now?'实时聊天室请在口袋48查看':'正在读取弹幕…';
 const status=s=>{if(ticket===id)$('tip').textContent=s};
 try{
  let info;
  try{
   info=await api(live+'getLiveOne',{liveId:x.id});
   if(!info||String(info.user?.userId)!==uid||String(info.liveId)!==x.id)throw Error()
  }catch(err){
   const backup=x.vod?x:archive.find(row=>row.id===x.id);
   if(x.now||!['TypeError','TimeoutError'].includes(err.name)||!backup?.vod?.startsWith('https://idol-vod.48.cn/'+uid+'/'))throw err;
   info={playStreamPath:backup.vod,msgFilePath:backup.chat}
  }
  if(ticket!==id)return;
 if(!x.now)chat(info.msgFilePath,id);
 if(x.now&&Number(info.status)===3){status('本场直播已结束，请稍后刷新回放馆。');check();return}
 const u=new URL(info.playStreamPath);
 if(x.now&&u.protocol==='rtmp:'&&u.hostname==='idol.tv.48.cn'&&!u.username&&!u.password){
  const panel=$('external');panel.hidden=false;
  el(panel,'p','本场使用 RTMP 直播，请在口袋48 搜索郑柯炜，或复制地址，在 VLC 中选择「媒体 → 打开网络串流」。');
  el(panel,'button','复制直播地址').onclick=async()=>{
   try{await navigator.clipboard.writeText(u.href);status('已复制，请粘贴到播放器。')}catch{status('浏览器未允许复制，请在口袋48 观看。')}
  };
  status('直播地址可能过期，请勿转发。');return
 }
 if(u.protocol!=='https:'||!u.hostname.endsWith('.48.cn')||u.username||u.password)throw Error();
 v.onerror=()=>status('播放源不可用，请重试或使用口袋48。');
 v.onplaying=()=>status(x.now?'正在直播':'点击弹幕可跳到对应时间');
 v.onloadedmetadata=()=>{
 if(id!==ticket)return;
 if(!x.now){playing=x.id;const at=saved[x.id]?.at;if(at&&at<v.duration-1)v.currentTime=at}
 v.play().catch(()=>status('请点击视频内的播放键'))
 };
 if(/\.m3u8$/i.test(u.pathname)&&window.Hls?.isSupported()){
  hls=new Hls({enableWorker:false,maxBufferLength:25});hls.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)status('播放源加载失败，请重试或使用口袋48。')});hls.loadSource(u.href);hls.attachMedia(v)
 }else if(/\.(mp4|m4a|aac|mp3)$/i.test(u.pathname)||(/\.m3u8$/i.test(u.pathname)&&v.canPlayType('application/vnd.apple.mpegurl')))v.src=u.href;
 else status('此直播格式需要在口袋48客户端观看。')
 }catch{status('未获取到公开播放地址，请稍后重试。');if(!comments.length)box.textContent='暂无弹幕'}
}
const photoGroups=['全部','清新日常','甜美少女','青春学院','甜酷个性','华丽舞台','俏皮贴纸'];
function validPhoto(p){
 if(!p||!photoGroups.includes(p.style))return false;
 if(!p.source||p.source==='口袋48')return /^\d{8}-\d{6}$/.test(p.key)&&!p.post&&/^https:\/\/kd48-nosdn\.yunxinsvr\.com\/[\w+=/-]+$/.test(p.url);
 const key=/^\d{8}-\d{6}-w(\d{15,20})-\d{2}$/.exec(p.key);
 return p.source==='微博'&&key&&p.post==='https://www.sina.cn/news/detail/'+key[1]+'.html'&&
  /^https:\/\/wx[1-4]\.sinaimg\.cn\/large\/[a-zA-Z0-9]+\.jpg$/.test(p.url)
}
let photos=typeof roomPhotos==='undefined'?[]:roomPhotos.filter(validPhoto);
const photoPath=p=>'assets/album/'+p.key+'.jpg';
const shotDate=p=>p.key.slice(0,8).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1.$2.$3');
let album=[],index=0;
function show(i){
 if(!album.length)return;
 index=(i+album.length)%album.length;
 const p=album[index];
 $('large').src=photoPath(p);
 $('large').alt='郑柯炜 · '+p.style+' · '+shotDate(p);
 $('caption').textContent=p.style+'　'+(index+1)+' / '+album.length;
 $('photoDate').textContent=shotDate(p);
 $('photoOrigin').textContent=p.post?'来源　微博 · '+p.author:'来源　口袋48 · 郑柯炜房间';
 $('photoPost').hidden=!p.post;
 if(p.post)$('photoPost').href=p.post;else $('photoPost').removeAttribute('href');
 $('savePic').href=photoPath(p);$('savePic').download='郑柯炜-'+p.style+'-'+p.key+'.jpg';
 $('source').href=p.url;
 if(!$('light').open)$('light').showModal()
}
const batchSize=15;
function selectStyle(style,count=batchSize){
 for(const b of $('styles').children)b.setAttribute('aria-pressed',b.dataset.style===style?'true':'false');
 album=style==='全部'?photos:photos.filter(p=>p.style===style);
 $('gallery').replaceChildren();
 $('photoCount').textContent=album.length?album.length+' 张':'暂时没有可显示的照片';
 appendPhotos(count)
}
function appendPhotos(count=batchSize){
 const start=$('gallery').childElementCount,end=Math.min(start+count,album.length);
 for(let i=start;i<end;i++){
  const p=album[i];
  const b=el($('gallery'),'button',''),img=el(b,'img','');
  const source=p.source||'口袋48';
  img.alt='郑柯炜 · '+p.style+' · '+shotDate(p)+' · '+source;
  preview(img,'album/'+p.key);
  el(b,'em',source).setAttribute('aria-hidden','true');
  const caption=el(b,'span',shotDate(p));caption.setAttribute('aria-hidden','true');
  b.onclick=()=>show(i)
 }
 $('morePhotos').hidden=end>=album.length
}
$('morePhotos').onclick=()=>appendPhotos();
if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting&&!$('album').hidden&&!$('morePhotos').hidden&&!$('light').open)appendPhotos()
 },{rootMargin:'0px 0px 140px 0px'});
 observer.observe($('morePhotos'))
}
for(const style of photoGroups){
 const b=el($('styles'),'button',style);
 b.dataset.style=style;b.onclick=()=>selectStyle(style)
}
async function refreshAlbum(){
 if(location.protocol==='file:'||document.hidden||$('album').hidden||$('light').open)return;
 try{
  const r=await fetch('album.js?update='+Math.floor(Date.now()/600000),{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
  if(!r.ok)return;
  const data=(await r.text()).trim().match(/^const roomPhotos\s*=\s*(\[[\s\S]*\]);?$/);
  if(!data||$('light').open)return;
  const list=JSON.parse(data[1]);
  if(!Array.isArray(list)||!list.length||!list.every(validPhoto))return;
  if(JSON.stringify(list)===JSON.stringify(photos))return;
  photos=list;
  selectStyle($('styles').querySelector('[aria-pressed=true]').dataset.style,Math.max(batchSize,$('gallery').childElementCount))
 }catch{ /* 网络异常时仍可浏览已加载的照片 */ }
}
setInterval(refreshAlbum,600000);
$('prev').onclick=()=>show(index-1);$('next').onclick=()=>show(index+1);$('exit').onclick=()=>$('light').close();
$('light').onkeydown=e=>{if(e.key==='ArrowRight')show(index+1);if(e.key==='ArrowLeft')show(index-1)};
let touch;
$('large').ontouchstart=e=>{touch=e.touches.length===1?e.touches[0]:null};
$('large').ontouchend=e=>{
 if(!touch)return;
 const end=e.changedTouches[0],dx=end.clientX-touch.clientX,dy=end.clientY-touch.clientY;
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)show(index+(dx<0?1:-1));
 touch=null
};

const schedule=$('schedule'),today=bj(Date.now()).slice(0,10);
const panels=[...document.querySelectorAll('main>section')];
function route(){
 const hash=location.hash.slice(1),id=hash==='weibo'?'news':panels.some(x=>x.id===hash)?hash:'home';
 for(const panel of panels)panel.hidden=panel.id!==id;
 $('cheer').hidden=id==='home';
 const links=document.querySelectorAll('nav a');
 for(const link of links){
  if(link.hash==='#'+id){link.setAttribute('aria-current','page');document.title=(id==='board'?$('boardTitle'):link).textContent+' · 郑柯炜资料站'}
  else link.removeAttribute('aria-current')
 }
 document.querySelector('main').classList.add('ready');
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 if(id==='live')render();
 if(id==='album'){
  if(!$('styles').querySelector('[aria-pressed=true]'))selectStyle('全部');
  refreshAlbum()
 }
 window.scrollTo({top:0,behavior:'instant'})
}
window.addEventListener('hashchange',route);
route();
function countdown(id,md){
 const y=Number(today.slice(0,4)),target=(today.slice(5)>md?y+1:y)+'-'+md;
 const days=(Date.parse(target)-Date.parse(today))/86400000;
 $(id).textContent=days?'还有 '+days+' 天':'就是今天！'
}
countdown('birth','10-06');countdown('anniv','04-04');
const events=[...schedule.querySelectorAll('.event')].map(node=>{
 const start=node.querySelector('time').dateTime,title=node.querySelector('h3').textContent;
 return {node,start,title,day:start.slice(0,10)}
}).sort((a,b)=>a.start.localeCompare(b.start));
// 未指定截止时间的公开消息，从发布日北京时间零点起展示七天。
const updates=[...document.querySelectorAll('#news .news-card')].map(node=>{
 const day=node.querySelector('time').dateTime,start=Date.parse(day+'T00:00:00+08:00');
 const end=node.dataset.until?Date.parse(node.dataset.until):start+7*86400000;
 return {day,start,end,title:node.querySelector('span').textContent}
}).sort((a,b)=>b.start-a.start);
let nextTimer;
function showNext(){
 clearTimeout(nextTimer);
 const now=Date.now(),news=updates.find(x=>x.start<=now&&now<x.end);
 let deadline=Math.min(...updates.filter(x=>x.start>now).map(x=>x.start));
 function showEvent(link,team){
  const next=events.find(x=>!!x.team===team&&Date.parse(x.end||x.start)>now);
  const active=next&&Date.parse(next.start)<=now;
  link.href='#schedule';
  link.querySelector('small').textContent=(team?'公演行程 · H 队排期':'近期行程')+(active?' · 正在进行':'');
  link.querySelector('strong').textContent=next?next.day.slice(5).replace('-','.')+' '+next.start.slice(11,16)+'　'+next.title:
   team?'暂无已公布的 H 队公演':'暂无已确认的个人行程';
  link.onclick=()=>{
   monthView=(next?.day||bj(Date.now())).slice(0,7);
   selectScope(team?'team':'personal',next?.day)
  };
  if(next)deadline=Math.min(deadline,Date.parse(active?next.end:next.start))
 }
 showEvent($('personalFeature'),false);
 const feature=$('feature');
 if(news){
  feature.href='#news';feature.onclick=null;
  feature.querySelector('small').textContent='公开动态';
  feature.querySelector('strong').textContent=news.day.slice(5).replace('-','.')+'　'+news.title;
  deadline=Math.min(deadline,news.end)
 }else showEvent(feature,true);
 if(Number.isFinite(deadline))nextTimer=setTimeout(showNext,Math.min(deadline-now,2147483647))
}
window.addEventListener('pageshow',showNext);
window.addEventListener('hashchange',showNext);
const cal=document.createElement('div');cal.className='calendar';
$('scopes').after(cal);
const calBody=el(cal,'div',''),agenda=el(cal,'div','');agenda.className='agenda';
const topRow=el(calBody,'div','');topRow.className='row';
const back=el(topRow,'button','‹'),monthTitle=el(topRow,'strong',''),forward=el(topRow,'button','›');
back.setAttribute('aria-label','上个月');forward.setAttribute('aria-label','下个月');
const grid=el(calBody,'div','');grid.className='monthgrid';
const resetMonth=el(calBody,'button','回到本月');resetMonth.className='thisMonth';
let monthView=today.slice(0,7);
function monthShift(n){const d=new Date(monthView+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);monthView=d.toISOString().slice(0,7);drawCalendar()}
back.onclick=()=>monthShift(-1);forward.onclick=()=>monthShift(1);resetMonth.onclick=()=>{monthView=today.slice(0,7);drawCalendar()};
function prepareEvent(x){
 if(Date.parse(x.start)<Date.now())el(x.node.lastElementChild,'small','已过开始时间');
 x.node.remove()
}
events.forEach(prepareEvent);
let selectedDay='',scope='all';
for(const b of $('scopes').children)b.onclick=()=>selectScope(b.dataset.scope);
function selectScope(value,day){
 scope=value;
 for(const item of $('scopes').children)item.setAttribute('aria-pressed',item.dataset.scope===value);
 drawCalendar(day)
}
function drawCalendar(selected=''){
 selectedDay=selected;
 grid.replaceChildren();agenda.replaceChildren();
 const [y,m]=monthView.split('-').map(Number);
 monthTitle.textContent=y+' 年 '+m+' 月';
 const visible=events.filter(x=>x.day.startsWith(monthView)&&(scope==='all'||(scope==='team'?x.team:!x.team)));
 for(const d of '一二三四五六日')el(grid,'small',d);
 for(let i=0;i<(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;i++)el(grid,'span','');
 for(let n=1;n<=new Date(Date.UTC(y,m,0)).getUTCDate();n++){
  const date=monthView+'-'+String(n).padStart(2,'0'),entries=visible.filter(x=>x.day===date),has=entries.length;
  const cell=el(grid,has?'button':'span',n);
  if(date===today)cell.classList.add('today');
  if(has){
   cell.classList.add('booked');
   if(entries.every(x=>x.team))cell.classList.add('teamDay');
   if(has>1)cell.classList.add('multi');
   cell.setAttribute('aria-label',date+' 查看 '+has+' 场行程');cell.onclick=()=>drawCalendar(date===selected?'':date)
  }
  if(date===selected)cell.classList.add('chosen')
 }
 el(agenda,'label',selected?selected+'　 /　 当日行程':'本月行程　 /　 '+visible.length+' 场');
 if(!visible.length)el(agenda,'p',scope==='team'?'本月暂无已公布的 H 队公演。':'本月暂无已确认的行程。');
 for(const x of visible)if(!selected||selected===x.day)agenda.append(x.node)
}
showNext();drawCalendar();
async function loadSchedule(team=false){
 try{
  const r=await fetch(team?'shows.json':'cloud.json',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(45000)});
  if(!r.ok)return;
  const rows=await r.json();
  if(!Array.isArray(rows))return;
  const fixed=events.filter(x=>!x.fromFeed||x.team!==team);
  const added=[];
  for(const row of rows){
   if(!row.title||(team?row.team!=='HII':row.member!=='郑柯炜'||!row.category))continue;
   if(!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(row.start)||(row.end&&!/^\d\d:\d\d$/.test(row.end)))continue;
   const day=row.start.slice(0,10),start=row.start.replace(' ','T')+':00+08:00';
   const end=row.end?day+'T'+row.end+':00+08:00':null;
   if(!Number.isFinite(Date.parse(start))||(end&&!(Date.parse(end)>Date.parse(start))))continue;
   if(fixed.some(x=>!x.fromFeed&&!team&&x.start===start)||added.some(x=>x.start===start))continue;
   const node=document.createElement('div');node.className='event';
   const date=el(node,'div',''),info=el(node,'div',''),title=row.title;
   el(date,'time',day.slice(5).replace('-','.')).dateTime=start;el(date,'br','');date.append(day.slice(0,4));
   if(team)node.classList.add('teamShow');
   el(info,'label',team?'H 队公演　·　团队排期':row.category+'　·　SNH48-'+row.member);el(info,'h3',title);
   const venue=team?row.venue:'';
   info.append(row.start.slice(11)+(row.end?'–'+row.end:'')+(venue?'　·　'+venue:''));el(node,'div','');
   const x={node,start,end,day,title,fromFeed:true,team};prepareEvent(x);added.push(x)
  }
  events.splice(0,events.length,...fixed,...added);events.sort((a,b)=>a.start.localeCompare(b.start)||Number(!!a.team)-Number(!!b.team));
  showNext();drawCalendar(selectedDay)
 }catch{ /* 网络不可用时继续显示上一次核实的行程 */ }
}
if(location.protocol!=='file:'){
 const syncSchedule=()=>{loadSchedule();loadSchedule(true)};
 syncSchedule();
 setInterval(()=>{if(!document.hidden)syncSchedule()},600000)
}

document.querySelectorAll('.accounts button').forEach(button=>{
 const original=button.textContent;
 const field=button.parentElement.querySelector(original==='复制昵称'?'strong':'span');
 button.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(field.textContent);
   button.textContent='已复制';
  }catch{
   const range=document.createRange();
   range.selectNodeContents(field);
   const selection=window.getSelection();
   selection.removeAllRanges();
   selection.addRange(range);
   button.textContent='已选中，请复制';
  }
  setTimeout(()=>button.textContent=original,2000);
 };
});
