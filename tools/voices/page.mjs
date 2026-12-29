// node tools/voices/page.mjs <file.html>   Every line of the game as one page to read and comment on, numbered. Notes are kept by the page (collection "notes").
import {writeFileSync} from 'node:fs'
import {characters} from '../../src/people/characters.ts'
import {lines} from '../../src/people/dialogue.ts'
import {ALL_LINES} from '../../src/features/hotel/talk.ts'
const WHO={'tea seller':'pours tea at the stall','tea customer 1':'old regular at the tea stall','tea customer 2':'young, football','newspaper reader':'retired teacher with the paper','awning conversation 1':'gossips under the awning','awning conversation 2':'talks with Sajeevan','bus queue 1':'always late for work','bus queue 2':'college student','bus queue 3':'old woman with a shopping bag','bus queue 4':'goes to the gym','bus queue 5':'on leave from Dubai','phone call':'on the phone all day','office guard':'guards the office gate','shop browser 1':'bargains in shops','shop browser 2':'says bro','apron walker 1':'delivers parcels','apron walker 2':'nurse after night duty','apron walker 3':'old farmer','apron walker 4':'walks for his sugar','apron walker 5':'mother, works on Sundays','west walker 1':'theyyam drummer','west walker 2':'retired teacher','bus pavement walker 1':'auto driver on his day off','bus pavement walker 2':'mother, shopping','bus pavement walker 3':'sells lottery tickets','crossing family 1':'father with a child','crossing family 2':'mother of the child',driver:'driver of any vehicle you take',milma:'sells tea at the blue Milma shop'}
const OWN={talk:'You talk to them',tea:'You offer tea',bye:'You say goodbye',bump:'You bump into them',angry:'They are angry'}
const SHARED={bump:'You bump into somebody',block:'You stand in the way',horn:'You sound the horn at them',close:'You drive past too close',talk:'You talk to them',tea:'You offer tea',bye:'You say goodbye',laugh:'You do something silly',shove:'You push them',hold:'Others stop a fight',take:'You take a vehicle',give:'You bring the vehicle back',dare:'They dare you to fight',hit:'They hit you',hurt:'They are hit',struck:'A vehicle hit them',crash:'Others see the accident',chase:'They run after you',flee:'They run away',call:'They call for help',won:'They won the fight',calm:'They calm down',poop:'A crow hits you',milma:'At the Milma shop',cash:'You want to pay by phone',smoke:'You smoke with others'}
const people=[],times=[]
let n=0
const line=text=>{const [ml,en]=text.split(/\s·\s|\|/);return [++n,ml.trim(),en.trim()]}
for(const [id,{name,own}] of Object.entries(characters)){
  const groups=Object.entries(own).map(([topic,all])=>[OWN[topic],all.map(line)])
  if(groups.length) people.push({id:'p-'+id.replaceAll(' ','-'),name,who:WHO[id]??'',groups})
}
for(const [topic,all] of Object.entries(lines)) times.push({id:'t-'+topic,name:SHARED[topic]??topic,who:'anybody may say this',groups:[['',all.flat().map(line)]]})
times.push({id:'t-shop',name:'In the tea shop',who:'the tea maker and his guests',groups:['guest','maker'].map(s=>[s==='maker'?'Tea maker':'Guest',ALL_LINES.filter(l=>l.speaker===s).map(l=>line(l.ml+'|'+l.en))])})
const data=JSON.stringify([['People and their own lines',people],['Moments, said by anybody',times]]).replaceAll('<','\\u003c')
writeFileSync(process.argv[2],`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>What people say</title>
<meta name="claude:search" content="Every spoken line of the game Average Sunday, numbered, in Kannur Malayalam with English under it, sorted by person and by moment. Mark a line as good or weak and write a better one below it; the notes are kept. A dialogue list, script review.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+Chettan+2:wght@500;700;800&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fffaf0,#0f1412);--ink:light-dark(#17130d,#fdf1d3);--soft:light-dark(#6d6252,#b5a988);--line:light-dark(#e8dcc3,#2b332e);--top:light-dark(#ffb02e,#7a4a00);--topink:light-dark(#1b1206,#ffecba);--good:light-dark(#0b6b4f,#5fd3a8);--weak:light-dark(#b3261e,#ff9a8c);--field:light-dark(#fff,#18201c)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:500 16px/1.5 'Baloo Chettan 2','Noto Sans Malayalam',Manjari,system-ui,sans-serif;overflow-x:clip}
header{background:var(--top);color:var(--topink);padding:28px 16px 18px}
header>*,main{max-width:900px;margin-inline:auto}
h1{font-size:clamp(34px,7vw,52px);line-height:1.02;font-weight:800;margin:0 auto 8px}
header p{margin-block:0 16px;font-size:18px;line-height:1.35}
.tools{display:flex;gap:10px;flex-wrap:wrap;position:sticky;top:0}
select,input,textarea{font:inherit;font-size:17px;color:var(--ink);background:var(--field);border:1px solid var(--line);border-radius:12px;min-height:46px;padding:6px 14px}
.tools select{flex:1 1 240px}.tools input{flex:1 1 200px}
#state{flex:1 1 100%;font-size:15px;min-height:1.4em}
main{padding:8px 16px 80px}
h2{font-size:32px;line-height:1.05;font-weight:800;margin:44px 0 4px}
section{border-top:3px solid var(--ink);padding-top:12px;margin-top:28px}
h3{font-size:24px;line-height:1.1;font-weight:800;margin:0}h3+p{margin:2px 0 8px;color:var(--soft)}
h4{font-size:15px;font-weight:700;margin:14px 0 0;color:var(--soft)}
.l{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:0 8px;padding:10px 0;border-bottom:1px solid var(--line);align-items:start}
.l>b{font-size:17px;font-weight:700;color:var(--soft);padding-top:3px}
.l p{margin:0}.ml{font-size:20px;line-height:1.45}.en{color:var(--soft)}
.v{display:flex;gap:4px}
button{font:inherit;font-weight:700;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:none;color:inherit;cursor:pointer}
button[aria-pressed=true].good{background:var(--good);border-color:var(--good);color:var(--bg)}button[aria-pressed=true].weak{background:var(--weak);border-color:var(--weak);color:var(--bg)}
:focus-visible{outline:3px solid var(--top);outline-offset:2px}
.l textarea{grid-column:2/-1;margin-top:8px;width:100%;resize:vertical}
.more{width:100%;margin-top:12px;resize:vertical}
@media(max-width:560px){.l{grid-template-columns:34px minmax(0,1fr)}.v{grid-column:2;margin-top:8px}}
</style></head><body>
<header><h1>What people say</h1><p>All ${n} lines of the street. Mark one as weak and write how it should be, in Malayalam, Manglish or English. It is kept as you type.</p>
<div class="tools"><select id="pick" aria-label="Go to"><option value="">Everybody and every moment</option></select><input id="find" type="search" placeholder="Search a word or number" aria-label="Search"><span id="state" role="status"></span></div></header>
<main id="list"></main>
<script>{
const DATA=${data}
const $=i=>document.getElementById(i),el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
const list=$('list'),pick=$('pick'),find=$('find'),state=$('state'),rows=new Map(),notes={},busy=new Map()
let db=null
const tell=t=>{state.textContent=t}
function count(){const all=Object.values(notes).filter(n=>n.verdict||n.text);tell(db?all.length?all.length+' notes, saved':'Ready for your notes':'')}
async function push(id){
  if(!db||busy.has(id))return
  busy.set(id,1)
  let sent
  try{do{sent=JSON.stringify(notes[id]);await db.doc('notes/'+id).set(JSON.parse(sent))}while(sent!==JSON.stringify(notes[id]));count()}
  catch(e){tell('Not saved yet. Check the line and write once more.')}
  busy.delete(id)
}
const timers={}
function change(id,part,now){notes[id]={verdict:'',text:'',...notes[id],...part};clearTimeout(timers[id]);timers[id]=setTimeout(()=>push(id),now?0:700)}
function show(id){const r=rows.get(id),n=notes[id]||{};if(!r)return
  if(r.good){r.good.setAttribute('aria-pressed',n.verdict==='good');r.weak.setAttribute('aria-pressed',n.verdict==='weak');r.text.hidden=!(n.verdict==='weak'||n.text)}
  if(document.activeElement!==r.text&&r.text.value!==(n.text||''))r.text.value=n.text||''}
function field(id,label,extra){const t=el('textarea');t.rows=2;t.id='n-'+id;t.placeholder=label;t.setAttribute('aria-label',label);t.addEventListener('input',()=>change(id,{text:t.value,...extra}));return t}
for(const [title,parts] of DATA){
  list.append(el('h2','',title));const group=el('optgroup');group.label=title;pick.append(group)
  for(const p of parts){
    const s=el('section');s.id=p.id;s.append(el('h3','',p.name),el('p','',p.who))
    const o=el('option','',p.name);o.value=p.id;group.append(o)
    for(const [when,all] of p.groups){
      if(when)s.append(el('h4','',when))
      for(const [n,ml,en] of all){
        const id='l'+n,l=el('div','l'),w=el('div'),v=el('div','v'),good=el('button','good','Good'),weak=el('button','weak','Weak'),line={n,line:ml}
        const m=el('p','ml',ml);m.lang='ml';w.append(m,el('p','en',en));v.append(good,weak)
        const text=field(id,'How should '+n+' be?',line);text.hidden=true
        for(const [b,k] of [[good,'good'],[weak,'weak']])b.addEventListener('click',()=>{change(id,{verdict:(notes[id]||{}).verdict===k?'':k,...line},1);show(id);if(k==='weak'&&!text.hidden)text.focus()})
        l.append(el('b','',n),w,v,text);l.dataset.t=(n+' '+ml+' '+en).toLowerCase();rows.set(id,{good,weak,text});s.append(l)
      }
    }
    const more=field(p.id,'New lines, or a remark about '+p.name,{n:0,line:p.name});more.className='more';rows.set(p.id,{text:more});s.append(more);list.append(s)
  }
}
function filter(){const q=find.value.trim().toLowerCase(),only=pick.value
  for(const s of list.querySelectorAll('section')){let any=0
    for(const l of s.querySelectorAll('.l')){const on=!q||(/^\\d+$/.test(q)?l.dataset.t.startsWith(q+' '):l.dataset.t.includes(q));l.hidden=!on;l.style.display=on?'':'none';any+=on}
    s.hidden=(only&&s.id!==only)||!any}
  for(const h of list.querySelectorAll('h2'))h.hidden=!!(q||only)}
find.addEventListener('input',filter);pick.addEventListener('change',filter)
tell('Opening your notes')
const late=setTimeout(()=>{if(!db)tell('Notes cannot be saved in this view. Open the page while signed in.')},12000)
;(window.claude?.use?claude.use('db'):Promise.resolve(null)).then(got=>{
  clearTimeout(late)
  if(!got)return tell('Notes cannot be saved in this view. Open the page while signed in.')
  db=got
  db.collection('notes').limit(1000).onSnapshot(snap=>{for(const d of snap.docs){if(busy.has(d.id)||document.activeElement===rows.get(d.id)?.text)continue;notes[d.id]={...d.data()};show(d.id)}count()},()=>tell('The saved notes did not load. Open the page again.'))
  for(const id in notes)push(id)
})
}</script></body></html>`)
console.log(n,'lines')
