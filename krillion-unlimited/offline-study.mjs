import {STUDY_SCORE} from './study-rules.mjs';
let db;try{db=JSON.parse(localStorage.getItem('offline:study'))}catch{}db||={decks:[],runs:{}};
const copy=x=>JSON.parse(JSON.stringify(x)),id=()=>crypto.randomUUID();
const save=()=>{try{localStorage.setItem('offline:study',JSON.stringify(db))}catch{throw Error('Browser storage is full. Export or remove an old deck.')}};
const summary=d=>({...d,questions:undefined,total:d.questions.filter(q=>!q.deleted).length,mastered:d.questions.filter(q=>q.streak>=2&&!q.deleted).length,review:d.questions.filter(q=>q.streak===0&&q.attempts&&!q.deleted).length});
function create(title,questions){const deck={id:id(),title:title||'My offline deck',status:'ready',roundNo:0,questions:questions.map(q=>({...q,id:id(),difficulty:q.difficulty||'schooler',whyNot:q.whyNot||q.why_not||'',streak:0,attempts:0}))};db.decks.push(deck);save();return {deck:summary(deck)}}
export async function studyApi(path,data={}){
 const [route,query]=path.split('?'),params=new URLSearchParams(query);
 if(route==='study/decks')return {decks:db.decks.map(summary),mastered:db.decks.reduce((n,d)=>n+summary(d).mastered,0)};
 if(route==='study/import')return create(data.title,data.questions);
 if(route==='study/sample'){
  const bank=await(await fetch(new URL('./data/questions.json',import.meta.url))).json();
  return create('Captured trivia sample',bank.slice(0,10).map(p=>({text:p.text,options:[p.answers[0].answer,'No listed answer','None of these','Unknown'],answer:0,difficulty:'schooler'})));
 }
 if(route==='study/credits')return {balance:0,miniAvailable:false,adsOff:true,offline:true};
 if(route==='profile')return {ok:true};
 const deck=db.decks.find(d=>d.id===(data.deckId||params.get('id')));
 if(route==='study/deck')return {deck:summary(deck),questions:deck.questions.filter(q=>!q.deleted)};
 if(route==='study/deck/rename'){deck.title=data.title;save();return {deck:summary(deck)}}
 if(route==='study/deck/delete'){db.decks=db.decks.filter(d=>d!==deck);save();return {ok:true}}
 if(route==='study/question/delete'||route==='study/flag'){
  const q=db.decks.flatMap(d=>d.questions).find(q=>q.id===(data.id||data.questionId));
  if(q){if(route==='study/flag')q.flagged=data.reason||true;else q.deleted=!data.restore;save()}return {ok:true};
 }
 if(route==='study/question/save'){
  const d=db.decks.find(d=>d.id===data.deckId),q=d.questions.find(q=>q.id===data.id);
  if(q)Object.assign(q,data,{origin:'edited'});else d.questions.push({...data,id:id(),streak:0,attempts:0,origin:'edited'});save();return {ok:true};
 }
 if(['study/generate','study/revise','study/pump'].includes(route))throw Error('AI generation requires a server. Import a JSON question deck to study offline.');
 let s=db.runs[data.runId||params.get('run')];
 if(route==='study/start'){
  if(!deck)throw Error('Deck unavailable');
  const available=deck.questions.filter(q=>!q.deleted);if(!available.length)throw Error('Add questions to this deck first.');
  deck.roundNo++;const offset=((deck.roundNo-1)*7)%available.length;
  const questions=Array.from({length:Math.min(7,available.length)},(_,i)=>{const q=available[(offset+i)%available.length];return {...q,tier:q.difficulty}});
  s={runId:id(),deckId:deck.id,deck:summary(deck),roundNo:deck.roundNo,q:0,qStart:Date.now()+3000,questions,results:[],score:0,completed:false,pausedAt:null};db.runs[s.runId]=s;
 }
 if(!s)throw Error('Saved study run unavailable.');
 if(route==='study/end')s.completed=true;
 if(route==='study/next'&&!s.completed&&s.qStart===null){s.q++;s.qStart=Date.now()+3000}
 if(route==='study/pause'){if(data.paused&&!s.pausedAt)s.pausedAt=Date.now();else if(!data.paused&&s.pausedAt){s.qStart+=Date.now()-s.pausedAt;s.pausedAt=null}}
 if(route==='study/answer'){
  if(s.results.some(r=>r.q===data.q))return {alreadyScored:true,state:copy(s)};
  const q=s.questions[s.q],correct=!data.timeout&&data.choice===q.answer,tier=q.tier;
  const result={q:s.q,answer:q.answer,choice:data.choice,correct,tier,tierPlayed:tier,score:correct?STUDY_SCORE[tier]:0,quote:q.quote,whyNot:q.whyNot,resurfaces:s.roundNo+1};
  const saved=db.decks.find(d=>d.id===s.deckId).questions.find(x=>x.id===q.id);saved.attempts++;saved.streak=correct?saved.streak+1:0;
  s.results.push(result);s.score=s.results.reduce((n,r)=>n+r.score,0);s.qStart=null;s.completed=s.results.length===s.questions.length;s.serverNow=Date.now();save();return {result,state:copy(s)};
 }
 s.serverNow=Date.now();save();return copy(s);
}
