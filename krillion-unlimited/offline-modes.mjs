import {airAfter,noillirkScore,noillirkReady} from './mode-rules.mjs';
const questions=await(await fetch(new URL('./data/questions.json',import.meta.url))).json();
const normalize=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
let runs;try{runs=JSON.parse(localStorage.getItem('offline:modes'))||{}}catch{runs={}}
const save=()=>{try{localStorage.setItem('offline:modes',JSON.stringify(runs))}catch{}};
const copy=x=>JSON.parse(JSON.stringify(x));
// Review sheets arrive rarest first. Reverse mode needs the familiar answers first.
const familiarQuestions=questions.map(p=>({...p,answers:[...p.answers].sort((a,b)=>a.score-b.score)})).filter(noillirkReady);
const pool=s=>s.mode.startsWith('noillirk')?familiarQuestions:questions;
const prompt=s=>pool(s).find(p=>p.id===s.prompt.id);
function advance(s){const choices=pool(s), p=choices[(s.seed+s.round)%choices.length];s.prompt={id:p.id,text:p.text};s.roundStart=Date.now()+3000;}
export async function modeApi(path,data={}){
 const [route,query]=path.split('?'),q=new URLSearchParams(query);
 if(route==='board')return {rows:[]};
 let s=runs[data.runId||q.get('run')];
 if(route==='start'){
  if(!['endless','noillirk','noillirk-daily'].includes(data.mode))throw Error('This mode needs a live multiplayer server.');
  const now=Date.now(),id=crypto.randomUUID();
  s={runId:id,mode:data.mode,date:new Date().toISOString().slice(0,10),round:0,rounds:data.mode==='endless'?null:7,seed:Math.floor(Math.random()*questions.length),score:0,air:3,results:[],completed:false,serverNow:now};
  advance(s);runs[id]=s;
 }
 if(!s)throw Error('Saved run unavailable. Start a new game.');
 if(route==='answer'){
  if(s.results.some(r=>r.round===data.round))return {alreadyScored:true,state:copy(s)};
  if(s.completed||data.round!==s.round)throw Error('This round has ended.');
  const p=prompt(s),key=normalize(data.answer||''),a=p.answers.find(a=>[a.answer,...a.aliases||[]].some(v=>normalize(v)===key));
  if(!a&&!data.timeout&&!data.pass)return {rejected:true,message:'Answer not found. Try another.'};
  const rank=a?p.answers.indexOf(a)+1:null, reverse=s.mode.startsWith('noillirk'),oldAir=s.air;
  if(!reverse)s.air=airAfter(s.air,a?.tier);
  const result={round:s.round,answer:a?.answer||'',tier:a?.tier||null,score:reverse?(a?noillirkScore(rank):0):(a?.score||0),rank,board:p.answers.slice(0,10).map(a=>a.answer),passed:!!data.pass,airDelta:s.air-oldAir,promptText:p.text};
  s.results.push(result);s.score+=result.score;s.completed=reverse?s.results.length>=7:s.air<=0;s.roundStart=null;s.serverNow=Date.now();save();return {result,state:copy(s)};
 }
 if(route==='next'&&!s.completed&&s.roundStart===null){s.round++;advance(s);}
 s.serverNow=Date.now();save();return copy(s);
}
