const bank=await(await fetch(new URL('./data/bank.json',import.meta.url))).json();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const host=document.querySelector('main')||document.querySelector('article')||document.body;
const section=document.createElement('section');section.className='panel';
const dates=Object.keys(bank.daily).sort().reverse();
const sets=[...dates.map(date=>({key:date,label:date,prompts:bank.daily[date].prompts,play:'./index.html?replay='+date})),...bank.dives.map(d=>({key:String(d.no),label:'Dive '+d.no,prompts:d.prompts,play:'./unlimited.html?dive='+d.no}))];
section.innerHTML='<h1>Offline question library</h1><p>All captured daily and pack sets, with their complete captured answer sheets.</p><label>Question set <select id="offline-set">'+sets.map(s=>'<option value="'+s.key+'">'+esc(s.label)+'</option>').join('')+'</select></label><div id="offline-sheet"></div>';
host.prepend(section);
function render(){const s=sets.find(s=>s.key===section.querySelector('select').value);section.querySelector('#offline-sheet').innerHTML='<p><a class="quiet" href="'+s.play+'">Play this dive</a></p>'+s.prompts.map(p=>'<details><summary>'+esc(p.text)+' · '+p.answers.length+' answers</summary><ul>'+p.answers.map(a=>'<li>'+esc(a.answer)+' — '+a.score+' points'+(a.aliases?.length?' <small>('+a.aliases.map(esc).join(', ')+')</small>':'')+'</li>').join('')+'</ul></details>').join('');}
const selected=new URLSearchParams(location.search).get('set');if(sets.some(s=>s.key===selected))section.querySelector('select').value=selected;
section.querySelector('select').onchange=render;render();
