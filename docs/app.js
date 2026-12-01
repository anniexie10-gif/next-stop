import {icon} from './icons.js'
import {databaseURL} from './config.js'
import {openRoom} from './store.js'
const $=q=>document.querySelector(q), content=$('#content'), dialog=$('#dialog')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const localDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
const pad=n=>String(n).padStart(2,'0'), date=d=>new Date(d+'T12:00:00Z'), key=d=>d.toISOString().slice(0,10)
const weekLabel=d=>'星期'+'日一二三四五六'[date(d).getUTCDay()]
const shortDate=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日'
const monthLabel=m=>m.slice(0,4)+'年 '+Number(m.slice(5))+'月'
const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60)
const tm=s=>s?Number(s.slice(0,2))*60+Number(s.slice(3)):NaN
const labelSpan=spans=>spans.map(([a,b])=>clock(a)+'–'+clock(b)).join('、')
const presets=[['上午','rise',540,720],['中午','sun',720,840],['下午','cloud',840,1080],['晚上','moon',1080,1320]]
const pages={calendar:['下一站',''],compare:['时间对照','看看哪段时间能碰面，也看看彼此留下的备注。'],journal:['出游手记','把一起走过的地方，写成图文手记。']}
let data={today:localDay(),end:'2028-06-30',seat:1,members:1,days:[],memories:[]}
let selected=data.today,month=selected.slice(0,7),page='calendar',filter='全部',netOK=false,seq=0,saving=false,cache='',toastTimer
const drafts=new Map()
const draftKey=()=>selected
const memberName=seat=>seat===1?'Annie':'Austin'
const items=d=>data.days.filter(i=>i.day===d)
const mine=d=>items(d).find(i=>i.seat===data.seat)
const other=d=>items(d).find(i=>i.seat!==data.seat)
const hasContent=r=>r && (r.spans.length||r.place||r.note)
const notify=s=>{clearTimeout(toastTimer);$('#toast').textContent=s;toastTimer=setTimeout(()=>$('#toast').textContent='',3200)}
function ranges(spans) {
  const out=[]
  for(const [a,b] of [...spans].sort((a,b)=>a[0]-b[0])){
    const last=out.at(-1)
    if(last&&a<=last[1]) last[1]=Math.max(last[1],b);else out.push([a,b])
  }
  return out
}
function intersection(a,b){return a.flatMap(([x,y])=>b.map(([u,v])=>[Math.max(x,u),Math.min(y,v)]).filter(([s,e])=>s<e))}
function difference(a,b){return b.reduce((parts,[u,v])=>parts.flatMap(([x,y])=>u>=y||v<=x?[[x,y]]:[[x,Math.max(x,u)],[Math.min(v,y),y]].filter(([s,e])=>s<e)),a)}
function blankDraft(){
  const r=mine(selected)||{spans:[],place:'',note:'',rev:null}
  const flags=presets.map(([,,a,b])=>r.spans.some(([s,e])=>s<=a&&e>=b))
  const rest=difference(r.spans,presets.filter((_,i)=>flags[i]).map(p=>p.slice(2)))
  return {flags,custom:rest.map(([a,b])=>[clock(a),clock(b)]),place:r.place,note:r.note,rev:r.rev}
}
function draft(){return drafts.get(draftKey())||blankDraft()}
function edit(){const d=draft();drafts.set(draftKey(),d);return d}
function stamp(){const el=$('#savestate');if(el)el.innerHTML='<span class="dot"></span>'+(drafts.has(draftKey())?'本日有未保存的更改':netOK?'已同步':'连接中')}
let store=null
const routeBase=location.href.split('#')[0].split('?')[0]
const storagePrefix='meetmap:'+routeBase+':'
const incoming=new URLSearchParams(location.hash.slice(1)).get('room')
const validRoom=k=>typeof k==='string' && /^[a-f0-9]{64}$/.test(k)
if(validRoom(incoming))localStorage.setItem(storagePrefix+'room',incoming)
const room=incoming!==null?incoming:localStorage.getItem(storagePrefix+'room')
if(incoming!==null)history.replaceState(null,'',location.pathname+location.search+'#calendar')
const personKey=storagePrefix+room+':seat'
let seat=Number(localStorage.getItem(personKey))
function connect(){
 if(validRoom(room)&&databaseURL&&[1,2].includes(seat))store=openRoom(databaseURL.replace(/\/+$/,''),room,seat,localDay)
}
connect()
async function request(path,opts){
 if(path==='/api/state')return store.state()
 if(path==='/api/day')return store.saveDay(JSON.parse(opts.body))
 if(path==='/api/memory')return store.saveMemory(opts.body)
}
function gate(){
 const message=!databaseURL?'请先使用压缩包里的配置助手连接共享数据库。':!validRoom(room)?'请打开带有 #room= 的完整共享链接。':'选择你的名字，这台设备会记住你的选择。'
 content.innerHTML='<div class="panel gate"><h2>进入双人空间</h2><p>'+message+'</p>'+(databaseURL&&validRoom(room)?'<button data-seat="1">Annie</button><button data-seat="2">Austin</button>':'')+'</div>'
}
const imageCache=new Map()
async function fillPhotos(){
 for(const img of document.querySelectorAll('img[data-image]')){
  const id=img.dataset.image
  if(!imageCache.has(id))imageCache.set(id,store.photo(id))
  try{img.src=await imageCache.get(id)}catch{imageCache.delete(id);img.alt='照片暂时无法载入'}
 }
}
async function sync(){
 if(!store)return
 const order=++seq
 try{
   const fresh=await request('/api/state',{cache:'no-store'})
   if(order!==seq)return
   const v=JSON.stringify(fresh), changed=v!==cache
   data=fresh;netOK=true;$('#network').textContent=''
   if(selected<data.today){selected=data.today;month=selected.slice(0,7)}
   if(changed){cache=v;if(page==='calendar'){const focused=$('.editor')?.contains(document.activeElement);if(focused||drafts.has(draftKey())){const target=$('.calendar-panel');if(target)target.innerHTML=calendar()}else render()}else render()}
   stamp()
 }catch(e){if(order!==seq)return;netOK=false;$('#network').textContent=e.message+'。连接恢复后会自动同步。';const el=$('#savestate');if(el)el.textContent='等待同步'}
}
function dot(type){return '<i class="dot '+type+'"></i>'}
function monthShift(m,n){const v=date(m+'-01');v.setUTCMonth(v.getUTCMonth()+n);return key(v).slice(0,7)}
function calendar(){
 const first=date(month+'-01'),offset=(first.getUTCDay()+6)%7,limit=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
 let cells=''
 for(let n=0;n<Math.ceil((offset+limit)/7)*7;n++){
  const v=new Date(first);v.setUTCDate(n-offset+1);const d=key(v), inside=d.startsWith(month)&&d>=data.today&&d<=data.end
  const m=mine(d),o=other(d),shared=intersection(m?.spans||[],o?.spans||[]).length
  let marks=''
  if(inside){if(shared)marks+=dot('both');else{for(const r of [m,o])if(r?.spans.length)marks+=dot(r.seat===1?'me':'friend')}
    if(m?.note||o?.note||m?.place||o?.place)marks+=icon('bookmark')}
  cells+='<button class="day '+(d===selected?'selected':'')+'" '+(inside?'':'disabled')+' data-day="'+d+'" aria-label="'+d+'" aria-pressed="'+(d===selected)+'"><span class="number">'+v.getUTCDate()+'</span>'+(inside&&d===data.today?'<span class="today-tag">今天</span>':'')+'<span class="daymarks">'+marks+'</span></button>'
 }
 let opts=''
 for(let s=data.today.slice(0,7);s<=data.end.slice(0,7);s=monthShift(s,1))opts+='<option value="'+s+'" '+(s===month?'selected':'')+'>'+monthLabel(s)+'</option>'
 return '<div class="headrow"><h2 class="cardtitle">'+icon('cal')+'<span class="monthpick">'+monthLabel(month)+'<i class="chev">'+icon('down')+'</i><select aria-label="选择月份" id="monthpick">'+opts+'</select></span></h2><div class="monthnav"><button class="icon-btn" data-month="-1" aria-label="上个月" '+(month<=data.today.slice(0,7)?'disabled':'')+'>'+icon('prev')+'</button><button data-today>今天</button><button class="icon-btn" data-month="1" aria-label="下个月" '+(month>=data.end.slice(0,7)?'disabled':'')+'>'+icon('next')+'</button></div></div><div class="legend"><span>'+dot('me')+memberName(1)+' 有空</span><span>'+dot('friend')+memberName(2)+' 有空</span><span>'+dot('both')+'共同有空</span><span>'+icon('bookmark')+'有备注</span></div><div class="week">'+Array.from('一二三四五六日',(c,i)=>'<span class="'+(i>4?'wknd':'')+'">周'+c+'</span>').join('')+'</div><div class="grid">'+cells+'</div><div class="calendar-foot"><span class="meta-info">'+icon('range')+data.today.replaceAll('-','.')+' — 2028.06.30</span><span class="status" id="savestate"></span></div>'
}
function inputLabel(i,s,optional){return '<div class="field-label">'+icon(i)+s+(optional?'<small>选填</small>':'')+'</div>'}
function editor(){
 const d=draft()
 return '<div class="editor-header"><div class="tear"><small>'+Number(selected.slice(5,7))+' 月</small><strong>'+Number(selected.slice(8))+'</strong></div><div><h2>当日安排</h2><p>'+shortDate(selected)+' · '+weekLabel(selected)+'</p></div><i class="corner-icon">'+icon('pencil')+'</i></div><form class="formbody" id="dayform"><div class="field-group">'+inputLabel('time',memberName(data.seat)+' 的空闲时段')+'<div class="presets">'+presets.map(([n,i,a,b],k)=>'<button type="button" class="preset '+(d.flags[k]?'on':'')+'" data-preset="'+k+'" aria-pressed="'+d.flags[k]+'" title="'+clock(a)+'–'+clock(b)+'">'+icon(i)+n+'</button>').join('')+'</div><div id="selected-spans" class="spanlist">'+labelSpan(presets.filter((_,i)=>d.flags[i]).map(p=>p.slice(2)))+'</div>'+d.custom.map(([a,b],i)=>'<div class="customrow"><input aria-label="开始时间" type="time" value="'+esc(a)+'" data-custom="'+i+'" data-bound="0" required> 至 <input aria-label="结束时间" type="'+(b==='24:00'?'text':'time')+'" value="'+esc(b)+'" data-custom="'+i+'" data-bound="1" required><button type="button" class="xbtn" data-remove="'+i+'" aria-label="移除时段">'+icon('x')+'</button></div>').join('')+'<button type="button" class="customadd" data-add>'+icon('plus')+'自定义时段</button></div><div class="field-group"><label for="place">'+inputLabel('pin','想去的地方',true)+'</label><input class="input" id="place" maxlength="150" placeholder="例如：河边散步、看一场展" value="'+esc(d.place)+'"></div><div class="field-group"><label for="note">'+inputLabel('note','日期备注',true)+'</label><textarea id="note" maxlength="800" placeholder="记下特别的日子，也可以只写备注…">'+esc(d.note)+'</textarea></div><div class="formerror" role="alert" id="dayerror"></div><button class="save" type="submit" '+(saving?'disabled':'')+'>'+icon('save')+(saving?'正在保存…':'保存安排')+'</button></form>'
}
function compare(){
 const myName=memberName(data.seat),friendName=memberName(3-data.seat)
 const myOnly='仅 '+myName+' 有空',friendOnly='仅 '+friendName+' 有空'
 const filters=['全部','共同有空',friendOnly,myOnly,'日期备注']
 let rows=''
 for(const day of [...new Set(data.days.filter(hasContent).map(x=>x.day))].sort()){
  const m=mine(day),o=other(day),a=m?.spans||[],b=o?.spans||[]
  const parts=[['共同有空','green',labelSpan(intersection(a,b))],[friendOnly,'gold',labelSpan(difference(b,a))],[myOnly,'gray',labelSpan(difference(a,b))]]
  for(const [r,who] of [[m,myName],[o,friendName]])if(r){if(r.place)parts.push(['日期备注','notes',who+' 想去：'+r.place]);if(r.note)parts.push(['日期备注','notes',who+' 的备注：'+r.note])}
  const visible=parts.filter(([k,,v])=>v&&(filter==='全部'||k===filter))
  if(visible.length)rows+='<article class="compare-day"><h3>'+day.slice(0,4)+'年'+shortDate(day)+' · '+weekLabel(day)+'</h3>'+visible.map(([k,c,v])=>'<div class="compare-line"><span class="badge '+c+'">'+k+'</span><span class="contenttext">'+esc(v)+'</span></div>').join('')+'</article>'
 }
 return '<div class="panel section-panel"><h2 class="section-title">'+icon('layers')+'我们的时间</h2><div class="filters">'+filters.map(f=>'<button data-filter="'+f+'" class="'+(filter===f?'on':'')+'" aria-pressed="'+(filter===f)+'">'+f+'</button>').join('')+'</div>'+(rows||empty('layers',filter==='全部'?'还没有时间安排':'暂无“'+filter+'”的内容','在日历中保存时段或备注后，就能在这里查看。','回到出游日历'))+'</div>'
}
function empty(ic,title,txt,back){return '<div class="empty"><span class="ic">'+icon(ic)+'</span><h3>'+title+'</h3><p>'+txt+'</p>'+(back?'<a class="secondary" href="#calendar">'+back+'</a>':'')+'</div>'}
function journal(){
 const cards=data.memories.map(p=>'<article class="entry"><h3>'+p.day.slice(0,4)+'年'+shortDate(p.day)+'<span class="author '+(p.seat===1?'mine':'friend')+'">'+memberName(p.seat)+'</span></h3><p class="contenttext">'+esc(p.body)+'</p>'+(p.images.length?'<div class="photos">'+p.images.map((k,i)=>'<button data-photo="'+esc(k)+'" aria-label="查看第 '+(i+1)+' 张照片"><img loading="lazy" data-image="'+esc(k)+'" alt="出游照片 '+(i+1)+'"></button>').join('')+'</div>':'')+'</article>').join('')
 return '<div class="panel section-panel"><div class="headrow mem-head"><h2 class="section-title">'+icon('album')+'我们的出游手记</h2><button class="save" data-compose>'+icon('plus')+'写手记</button></div>'+(cards?'<div class="entries">'+cards+'</div>':empty('album','第一篇手记，从这里开始','出游后，写几句话或上传照片，把这一趟留下来。'))+'</div>'
}
function render(){
 if(!store){gate();return}
 $('#switch').hidden=false;$('#switch').textContent=memberName(seat)+' · 切换';$('#share').hidden=false
 page=location.hash.slice(1) in pages?location.hash.slice(1):'calendar'
 document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===page);if(a.dataset.nav===page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
 $('.hero-kicker').hidden=page==='calendar';$('#subtitle').hidden=page==='calendar'
 $('#title').textContent=pages[page][0];$('#subtitle').textContent=pages[page][1];document.title=pages[page][0]+' · 碰个面'
 content.innerHTML=page==='calendar'?'<div class="workspace"><div class="panel calendar-panel">'+calendar()+'</div><section class="panel editor">'+editor()+'</section></div>':page==='compare'?compare():journal()
 stamp();if(page==='journal')fillPhotos()
}
function updateEditor(){const el=$('.editor');if(el)el.innerHTML=editor();stamp()}
function choose(d){selected=d;month=d.slice(0,7);render()}
content.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return
 const ds=b.dataset
 if(ds.seat){seat=Number(ds.seat);localStorage.setItem(personKey,String(seat));data.seat=seat;connect();render();sync();return}
 if(ds.day)choose(ds.day)
 else if(ds.month){month=monthShift(month,Number(ds.month));render()}
 else if('today' in ds)choose(data.today)
 else if('preset' in ds){const d=edit(),i=Number(ds.preset);d.flags[i]=!d.flags[i];updateEditor()}
 else if('add' in ds){edit().custom.push(['','']);updateEditor();$('.customrow:last-of-type input')?.focus()}
 else if('remove' in ds){edit().custom.splice(Number(ds.remove),1);updateEditor()}
 else if(ds.filter){filter=ds.filter;render()}
 else if('compose' in ds)compose()
 else if(ds.photo){$('#dialog-body').innerHTML=dialogHead('出游照片')+'<img class="pic-view" data-image="'+esc(ds.photo)+'" alt="出游照片大图">';dialog.showModal();fillPhotos()}
})
content.addEventListener('change',ev=>{if(ev.target.id==='monthpick'){month=ev.target.value;render()}})
content.addEventListener('input',ev=>{const t=ev.target;if(t.id==='place'||t.id==='note')edit()[t.id]=t.value;else if(t.dataset.custom!=null)edit().custom[Number(t.dataset.custom)][Number(t.dataset.bound)]=t.value;stamp()})
content.addEventListener('submit',async e=>{
 e.preventDefault();if(saving)return
 const d=draft(),day=selected,spans=presets.filter((_,i)=>d.flags[i]).map(p=>p.slice(2))
 for(const [s,t] of d.custom){const a=tm(s),b=tm(t);if(!Number.isFinite(a+b)||a<0||b>1440||b<=a){$('#dayerror').textContent='结束时间需要晚于开始时间。';return}spans.push([a,b])}
 saving=true;const btn=e.target.querySelector('[type=submit]');btn.disabled=true;btn.textContent='正在保存…'
 try{await request('/api/day',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({day,spans:ranges(spans),place:d.place,note:d.note,rev:d.rev})});drafts.delete(day);await sync();notify('安排已保存')}catch(err){if(err.status===409){await sync();if(confirm(err.message+'。现在载入最新版本？')){drafts.delete(day);render()}}else if($('#dayerror'))$('#dayerror').textContent=err.message}
 finally{saving=false;if(document.contains(btn)){btn.disabled=false;btn.innerHTML=icon('save')+'保存安排'}else if(page==='calendar')updateEditor()}
})
function dialogHead(t){return '<div class="dlg-head"><h2>'+t+'</h2><button type="button" class="xbtn" data-close aria-label="关闭">'+icon('x')+'</button></div>'}
let photos=[],urls=[],writing=false
function clearFiles(){urls.forEach(URL.revokeObjectURL);urls=[]}
function showFiles(){clearFiles();urls=photos.map(f=>URL.createObjectURL(f));$('#previews').innerHTML=urls.map((u,i)=>'<button type="button" data-drop="'+i+'" aria-label="移除第 '+(i+1)+' 张照片"><img src="'+u+'" alt="待上传照片"><span>×</span></button>').join('')}
function compose(){
 photos=[];clearFiles();const id=crypto.randomUUID()
 $('#dialog-body').innerHTML=dialogHead('写出游手记')+'<form id="postform"><div class="field-group"><label for="postday">'+inputLabel('cal','出游日期')+'</label><input type="date" id="postday" value="'+data.today+'" max="'+data.today+'" required></div><div class="field-group"><label for="posttext">'+inputLabel('pencil','出游记录')+'</label><textarea id="posttext" maxlength="3000" rows="4" placeholder="这一趟去了哪里？有什么想记住的瞬间？"></textarea></div><div class="field-group">'+inputLabel('pic','照片','选填')+'<label class="filebox">'+icon('plus')+'选择照片<input id="files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><div class="filehint">JPG、PNG、WebP，每张最多 3 MB，最多 6 张。</div><div id="previews" class="previews"></div></div><div id="posterror" class="formerror" role="alert"></div><button class="save dlg-save" type="submit">'+icon('save')+'保存手记</button></form>'
 $('#files').onchange=e=>{const added=Array.from(e.target.files);e.target.value='';if(photos.length+added.length>6||added.some(f=>f.size>3*1024*1024)){ $('#posterror').textContent='请最多选择 6 张照片，每张不超过 3 MB。';return}photos.push(...added);$('#posterror').textContent='';showFiles()}
 $('#postform').onsubmit=async e=>{e.preventDefault();if(writing)return;const body=$('#posttext').value.trim()
 if(!body&&!photos.length){$('#posterror').textContent='写下文字或选一张照片再保存。';return}
 const f=new FormData();f.set('id',id);f.set('day',$('#postday').value);f.set('body',body);photos.forEach(p=>f.append('images',p))
 writing=true;const btn=e.target.querySelector('[type=submit]');btn.disabled=true;btn.textContent='正在保存…'
 try{await request('/api/memory',{method:'POST',body:f});dialog.close();await sync();notify('手记已保存')}catch(err){$('#posterror').textContent=err.message}finally{writing=false;btn.disabled=false;btn.innerHTML=icon('save')+'保存手记'}}
 dialog.showModal()
}
dialog.addEventListener('click',e=>{if(writing)return;const b=e.target.closest('button');if(!b)return;if('close' in b.dataset)dialog.close();else if('drop' in b.dataset){photos.splice(Number(b.dataset.drop),1);showFiles()}})
dialog.addEventListener('cancel',e=>{if(writing)e.preventDefault()});dialog.addEventListener('close',clearFiles)
$('#switch').onclick=()=>{if((drafts.size||writing)&&!confirm('切换身份会清除未保存的编辑，继续吗？'))return;localStorage.removeItem(personKey);location.reload()}
$('#share').onclick=async()=>{const link=routeBase+'#room='+room;try{await navigator.clipboard.writeText(link);notify('共享链接已复制')}catch{window.prompt('复制完整共享链接',link)}}
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
window.addEventListener('hashchange',render);window.addEventListener('focus',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
if(store)data.seat=seat
render();sync();setInterval(()=>{if(!document.hidden)sync()},3000)
