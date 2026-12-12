const bank = await (await fetch(new URL('./data/bank.json', import.meta.url))).json();
const norm = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const read = () => {try{return JSON.parse(localStorage.getItem('offline:runs'))||{}}catch{return {}}};
const runs = read();
const save = () => {try {localStorage.setItem('offline:runs',JSON.stringify(runs));} catch { /* A storage limit must not interrupt a dive. */ }};
const copy = x => JSON.parse(JSON.stringify(x));
const sheets = s => s._prompts || (s.dive ? bank.dives.find(d=>d.no===s.dive)?.prompts : bank.daily[s.date]?.prompts);
const publicState = s => {const out=copy(s);delete out._prompts;return out;};
// Older copies stored every answer sheet in localStorage; keep only the run state.
for(const s of Object.values(runs)) if(sheets(s)) delete s._prompts;
export async function offlineApi(path,data){
 const [route,query] = path.split('?'), q = new URLSearchParams(query);
 if(route==='today')return copy(bank.today);
 if(route==='unlimited')return {dives:bank.dives.filter(d=>q.get('pack')?Math.floor(d.no/1000)===({geography:1,sports:2,nba:3,pokemon:4,movies:5,soccer:6,nfl:7,history:8,music:9,games:10,space:11,anime:12}[q.get('pack')]):d.no<1000)};
 if(route==='logbook/sync')return {signedIn:false};
 if(route==='feedback'){
  const key='offline:feedback', notes=JSON.parse(localStorage.getItem(key)||'[]');
  notes.push({...data,at:Date.now()});localStorage.setItem(key,JSON.stringify(notes));return {ok:true,local:true};
 }
 let state = runs[data?.runId||q.get('run')];
 if(route==='start'){
  const set = data.replay?bank.daily[data.replay]:data.practice?bank.dives.find(d=>d.no===(data.dive??1)):bank.daily[bank.today.date];
  if(!set)throw Error('This question set is unavailable in this offline capture.');
  const id = crypto.randomUUID?.()||String(Date.now());
  state={...copy(bank.today),runId:id,mode:data.practice?'practice':'daily',dive:data.practice&&!data.replay?set.no:null,date:data.replay||bank.today.date,prompts:set.prompts.map(p=>({id:p.id,text:p.text})),round:0,roundStart:Date.now()+3000,serverNow:Date.now(),pausedAt:null,completed:false,results:[],score:0};runs[id]=state;
 }else if(!state)throw Error('Saved dive unavailable. Begin a new dive.');
 if(route==='review')return {prompts:copy(sheets(state)),population:0,betterThan:null,dist:[]};
 if(route==='next'&&!state.completed&&state.roundStart===null){state.round++;state.roundStart=Date.now()+3000;}
 if(route==='pause'){if(data.paused&&!state.pausedAt)state.pausedAt=Date.now();else if(!data.paused){if(state.pausedAt&&state.roundStart!==null)state.roundStart+=Date.now()-state.pausedAt;state.pausedAt=null;}}
 if(route==='answer'){
  if(state.results.some(r=>r.round===data.round))return {alreadyScored:true,state:publicState(state)};
  if(data.round!==state.round||state.completed)throw Error('This round is no longer active.');
  if(state.pausedAt)throw Error('Resume the dive before answering.');
  const prompt=sheets(state)[state.round], raw=data.answer||'', key=norm(raw);
  const answer=prompt.answers.find(a=>[a.answer,...(a.aliases||[])].some(v=>norm(v)===key));
  if(!answer&&!data.timeout)return {rejected:true,message:'Answer not found in the captured answer bank. Try another.'};
  const result={round:state.round,answer:answer?.answer||raw,tier:answer?.tier||null,score:answer?.score||0,quip:answer?.quip||'',promptText:prompt.text};
  state.results.push(result);state.score+=result.score;state.roundStart=null;state.completed=state.results.length===7;state.serverNow=Date.now();save();return {result,state:publicState(state)};
 }
 state.serverNow=Date.now();save();return publicState(state);
}
