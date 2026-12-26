const $=id=>document.getElementById(id),uid='161808474',base=location.hostname==='127.0.0.1'&&location.search==='?local'?'/api/':'https://pocketapi.48.cn/',live='live/api/v1/live/';
function el(p,t,s){const e=document.createElement(t);e.textContent=s;p.append(e);return e}
const bj=t=>new Date(Number(t)+28800000).toISOString().slice(0,19).replace('T',' ');
async function api(path,data){
 const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',signal:AbortSignal.timeout(15000)});
 const a=await r.json();if(!r.ok||!a.success)throw Error('暂时无法连接口袋48');return a.content
}
const pics=['stage','maid','casual'];
pics.forEach((p,i)=>{
 const b=el($('thumbs'),'button',''),img=el(b,'img','');img.src='assets/kewei-'+p+'.png';img.alt='郑柯炜写真 '+(i+1);
 b.onclick=()=>{const main=$('mainPic');main.src=img.src;main.classList.remove('swap');void main.offsetWidth;main.classList.add('swap');$('num').textContent='0'+(i+1)+'　/　03';
 [...$('thumbs').children].forEach(x=>x.classList.toggle('active',x===b))};
 if(!i)b.className='active'
});
let days=[];try{days=JSON.parse(localStorage.getItem('kk-heart')||'[]')}catch{}
function heart(){
 $('cheer').textContent=days.includes(bj(Date.now()).slice(0,10))?'♥　今日已应援':'♡　今日应援';
 $('days').textContent='你已为柯柯点亮 '+days.length+' 天'
}
$('cheer').onclick=()=>{const d=bj(Date.now()).slice(0,10);if(!days.includes(d))days.push(d);heart();try{localStorage.setItem('kk-heart',JSON.stringify(days))}catch{$('days').textContent='本次应援已点亮，当前浏览器无法保存记录'}};heart();
let rows=archive.slice(),filter=0,limit=8,on=null;
function render(){
 const q=$('search').value.trim().toLowerCase();
 const list=rows.filter(x=>(!filter||(filter===2?x.kind===2:x.kind!==2))&&(x.date+' '+x.title).toLowerCase().includes(q));
 $('records').replaceChildren();
 for(const x of list.slice(0,limit)){
  const a=el($('records'),'article','');a.className='record';el(a,'time',x.date.slice(0,16));el(a,'em',x.kind===2?'电台':'视频');el(a,'strong',x.title);el(a,'span',x.duration);el(a,'button','▶　播放').onclick=()=>play(x)
 }
 if(!list.length)el($('records'),'p','没有匹配的回放，试试其他日期或标题。');
 $('more').hidden=limit>=list.length
}
$('search').oninput=()=>{limit=8;render()};$('more').onclick=()=>{limit+=12;render()};
[...$('chips').children].forEach((b,i)=>b.onclick=()=>{filter=i;limit=8;for(const x of $('chips').children)x.classList.toggle('selected',x===b);render()});
const mine=x=>String(x.userInfo?.userId)===uid&&x.userInfo?.starName==='郑柯炜';
async function check(){
 try{
  const a=await api(live+'getLiveList',{userId:uid,record:false,next:'0'});
  const x=a.liveList.find(v=>mine(v)&&Number(v.status)!==3);
  on=x?{id:String(x.liveId),title:x.title,now:true}:null;
  $('signal').textContent=x?'● 正在直播　'+x.title:'当前未显示在播　·　最近回放 '+rows[0].date.slice(0,10)
 }catch{on=null;$('signal').textContent='直播状态暂不可用'}
 $('watch').textContent=on?'▶　观看直播':'▶　播放最新回放'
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
  $('notice').textContent='已收录 '+rows.length+' 场 · 北京时间 · 来源 口袋48'
 }catch{$('notice').textContent=(await synced?'GitHub 同步目录 · ':'暂时无法更新，显示已有目录 · ')+rows.length+' 场 · 最近回放 '+rows[0].date}
 await check();$('refresh').disabled=false
}
$('watch').onclick=()=>play(on||rows[0]);$('refresh').onclick=refresh;
render();refresh();setInterval(()=>{if(!document.hidden)check()},90000);
api('posts/api/v1/posts/timeline/home',{userId:Number(uid),nextId:0,limit:6}).then(d=>{
 const box=$('posts');box.replaceChildren();
 for(const item of d.postsInfo){const x=item.postsInfo;if(String(x.userId)!==uid)continue;
 const a=el(box,'article','');el(a,'time',bj(x.createAt).slice(0,16));el(a,'p',(x.previewText||x.title||'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/?[a-z][^>]*>/gi,'').trim()||'图片动态，请在口袋48查看');el(a,'small','♡ '+(x.likeCount??'—')+'　·　评论 '+(x.commentCount??'—'))}
 if(!box.children.length)box.textContent='暂无公开动态'
}).catch(()=>{$('posts').textContent='暂时无法读取动态，请稍后刷新。'});
const player=$('player'),v=$('video'),box=$('lines');
let hls=null,ticket=0,comments=[],visible=[],active=-1;
function reset(){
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
v.ontimeupdate=sync;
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
 const info=await api(live+'getLiveOne',{liveId:x.id});if(ticket!==id)return;
 if(String(info.user.userId)!==uid||String(info.liveId)!==x.id)throw Error();
 if(!x.now)chat(info.msgFilePath,id);
 const u=new URL(info.playStreamPath);
 if(u.protocol!=='https:'||!u.hostname.endsWith('.48.cn')||u.username||u.password)throw Error();
 v.onerror=()=>status('播放源不可用，请重试或使用口袋48。');
 v.onplaying=()=>status(x.now?'正在直播':'点击弹幕可跳到对应时间');
 v.onloadedmetadata=()=>v.play().catch(()=>status('请点击视频内的播放键'));
 if(/\.m3u8$/i.test(u.pathname)&&window.Hls?.isSupported()){
  hls=new Hls({enableWorker:false,maxBufferLength:25});hls.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)status('播放源加载失败，请重试或使用口袋48。')});hls.loadSource(u.href);hls.attachMedia(v)
 }else if(/\.(mp4|m4a|aac|mp3)$/i.test(u.pathname)||(/\.m3u8$/i.test(u.pathname)&&v.canPlayType('application/vnd.apple.mpegurl')))v.src=u.href;
 else status('此直播格式需要在口袋48客户端观看。')
 }catch{status('未获取到公开播放地址，请稍后重试。');if(!comments.length)box.textContent='暂无弹幕'}
}
const sources=
{
  "kk-0.jpg": "https://www.snh48.com/images/member/zp_10358.jpg",
  "kk-1.jpg": "https://www.snh48.com/images/member/gs4_10358_1.jpg",
  "kk-2.jpg": "https://www.snh48.com/images/member/gs4_10358_2.jpg",
  "kk-3.jpg": "https://www.snh48.com/images/member/gs4_10358_3.jpg",
  "kk-4.jpg": "https://www.snh48.com/images/member/gs4_10358_4.jpg",
  "kk-5.jpg": "https://source.48.cn/2026/1225/161808474xhot9pmqk2o5kpu6hsu687us.jpg",
  "kk-8.jpg": "https://source.48.cn/2026/1219/161808474xpbgah5fcscwg4c8mr4ya2bw.jpg",
  "kk-10.jpg": "https://source.48.cn/2026/1212/161808474xy47zryqqhinamvfl1sf8w4p.jpg",
  "kk-13.jpg": "https://source.48.cn/2026/1210/161808474x6y57cqje6yz8ijt5m80p9rf.jpg",
  "kk-14.jpg": "https://source.48.cn/2026/1206/161808474xym8gwlahzhgm5ynlrjohdme.jpg",
  "kk-18.jpg": "https://source.48.cn/2026/1130/161808474xx40y8ai0mzqn8ipvq36ijdr.jpg",
  "kk-21.jpg": "https://source.48.cn/2026/1124/161808474xksf33x9jxjess7s4duqk5l0.jpg"
}
const album=[...Object.keys(sources),...pics.map(p=>'kewei-'+p+'.png')];let index=0;
function show(i){
 index=(i+album.length)%album.length;const name=album[index];
 $('large').src='assets/'+name;$('caption').textContent=(index<5?'官方写真':index<12?'直播封面':'原站写真')+' · '+(index+1)+' / '+album.length;
 $('source').href=sources[name]||$('large').src;
 if(!$('light').open)$('light').showModal()
}
album.forEach((name,i)=>{const b=el($('gallery'),'button',''),img=el(b,'img','');img.loading='lazy';img.alt='郑柯炜写真 '+(i+1);img.src='assets/'+name;b.onclick=()=>show(i)});
$('prev').onclick=()=>show(index-1);$('next').onclick=()=>show(index+1);$('exit').onclick=()=>$('light').close();
$('light').onkeydown=e=>{if(e.key==='ArrowRight')show(index+1);if(e.key==='ArrowLeft')show(index-1)};
