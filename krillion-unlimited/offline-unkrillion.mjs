const bank=await(await fetch(new URL('./data/questions.json',import.meta.url))).json();
const shuffle=a=>a.map(v=>[Math.random(),v]).sort((a,b)=>a[0]-b[0]).map(v=>v[1]);
const norm=s=>String(s).toLocaleLowerCase();
export async function unkrillionApi(path,data){
 if(path==='start')return {rounds:shuffle(bank).slice(0,7).map(p=>{const answer=p.answers[Math.floor(Math.random()*p.answers.length)].answer;return {answer,options:shuffle([p,...shuffle(bank.filter(q=>q.id!==p.id)).slice(0,3)]).map(q=>({id:q.id,text:q.text}))};})};
 if(path==='check'){
  const reveal=data.options.map(id=>{const p=bank.find(p=>p.id===id),a=p?.answers.find(a=>[a.answer,...a.aliases||[]].some(v=>norm(v)===norm(data.answer)));return {id,tier:a?.tier||null,score:a?.score||0}}),own=reveal.find(r=>r.id===data.promptId);
  return {reveal,tier:own?.tier||null,score:own?.score||0};
 }
 throw Error('Unknown offline action');
}
