import {packOf} from './packs-meta.mjs';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
export async function ranksApi(path,body){
 const profile=read('offline:profile',{nickname:'You',buddy:'krill',hidden:false});
 if(path==='profile'){
  Object.assign(profile,body||{});localStorage.setItem('offline:profile',JSON.stringify(profile));return profile;
 }
 const q=new URLSearchParams(path.split('?')[1]),board=q.get('board')||'daily',period=q.get('period')||'today';
 const history=Object.values(read('ok:history',{})),date=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
 const cutoff=period==='today'?date:period==='week'?new Date(Date.now()-6*86400000).toISOString().slice(0,10):'';
 const relevant=history.filter(r=>(!cutoff||r.date>=cutoff)&&(board==='daily'?r.mode==='daily':board==='study'?r.mode==='study':board==='multiplayer'?r.mode==='multiplayer':packOf(r.dive)===board));
 const value=relevant.reduce((n,r)=>n+(board==='study'?r.correct||0:r.score||0),0);
 const row={rank:1,name:profile.nickname,buddy:profile.buddy,value,you:true,hidden:profile.hidden};
 return {rows:relevant.length&&!profile.hidden?[row]:[],you:relevant.length?row:null,profile:{...profile,name:profile.nickname},total:relevant.length?1:0,rule:'Local browser scores · no remote leaderboard',resetsAt:null,dives:0};
}
