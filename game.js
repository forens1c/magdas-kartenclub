(()=>{'use strict';

const suits=['heart','diamond','club','spade'];
const dealSize=13, minimumOpening=30, jokerCount=3;
const deck=()=>Array.from({length:104},(_,i)=>({id:i,s:suits[Math.floor(i/13)%4],r:i%13+1}))
  .concat(Array.from({length:jokerCount},(_,i)=>({id:104+i,s:'joker',r:0})));
const isJoker=c=>c.s==='joker';
const same=(a,b)=>a.s===b.s&&a.r===b.r;
const rankPoints=(r,low=false)=>r===1?(low?1:11):Math.min(r,10);
const handPoints=cards=>cards.reduce((n,c)=>n+(isJoker(c)?20:rankPoints(c.r)),0);
function mix(source,rng){
  const cards=[...source];
  for(let i=cards.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]]}
  return cards;
}
function deal(rng=Math.random,level='keen'){
  const stock=mix(deck(),rng),hand=[],bot=[];
  for(let i=0;i<dealSize;i++){hand.push(stock.pop());bot.push(stock.pop())}
  return {hand,bot,stock,pile:[stock.pop()],melds:[],phase:'draw',rng,winner:null,opened:{Du:false,Cleo:false},pendingJoker:null};
}
function describeMeld(cards,bindings={},existingKind=null){
  if(cards.length<3||cards.length>13||new Set(cards.map(c=>c.id)).size!==cards.length)return null;
  const natural=cards.filter(c=>!isJoker(c)),jokers=cards.filter(isJoker).sort((a,b)=>a.id-b.id);
  if(natural.length<2)return null;
  const finish=(kind,values,ordered,lowAce=false)=>{
    const assigned={};
    ordered.forEach((c,i)=>{if(isJoker(c))assigned[c.id]=values[i]});
    return {kind,values,cards:ordered,bindings:assigned,points:values.reduce((n,v)=>n+rankPoints(v.r,lowAce),0)};
  };
  // Match by value, first reserving already-bound jokers, then fill open slots.
  const layout=values=>{
    const ordered=values.map(value=>natural.find(c=>same(c,value))||null);
    if(ordered.filter(Boolean).length!==natural.length)return null;
    const free=[];
    for(const c of jokers){
      if(!bindings[c.id]){free.push(c);continue}
      const i=values.findIndex(v=>same(v,bindings[c.id]));
      if(i<0||ordered[i])return null;
      ordered[i]=c;
    }
    let i=0;return ordered.map(c=>c||free[i++]);
  };
  if((!existingKind||existingKind==='Gruppe')&&cards.length<=4&&
      natural.every(c=>c.r===natural[0].r)&&new Set(natural.map(c=>c.s)).size===natural.length){
    const used=new Set(natural.map(c=>c.s));
    let valid=true;
    for(const c of jokers){
      const lock=bindings[c.id];
      if(!lock)continue;
      if(lock.r!==natural[0].r||!suits.includes(lock.s)||used.has(lock.s)){valid=false;break}
      used.add(lock.s);
    }
    if(valid){
      for(const s of suits)if(used.size<cards.length)used.add(s);
      const values=suits.filter(s=>used.has(s)).map(s=>({s,r:natural[0].r}));
      const ordered=layout(values);if(ordered)return finish('Gruppe',values,ordered);
    }
  }
  if(existingKind&&existingKind!=='Reihe'||!natural.every(c=>c.s===natural[0].s)||
     new Set(natural.map(c=>c.r)).size!==natural.length)return null;
  const s=natural[0].s, length=cards.length;
  let best=null;
  for(const high of [false,true]){
    const all=natural.map(c=>high&&c.r===1?14:c.r),min=Math.min(...all),max=Math.max(...all);
    const lo=Math.max(high?2:1,max-length+1),hi=Math.min(min,(high?14:13)-length+1);
    for(let start=lo;start<=hi;start++){
      const values=Array.from({length},(_,i)=>({s,r:start+i===14?1:start+i}));
      const ordered=layout(values);
      if(!ordered)continue;
      const candidate=finish('Reihe',values,ordered,start===1);
      if(!best||candidate.points>best.points)best=candidate;
    }
  }
  return best;
}
const meldOrder=(cards,bindings)=>describeMeld(cards,bindings)?.cards||[...cards];
const kind=cards=>describeMeld(cards)?.kind||null;
const handKey=who=>who==='Du'?'hand':'bot';

function candidates(hand){
  const byRank=Array.from({length:14},()=>[]),bySuit=Object.fromEntries(suits.map(s=>[s,[]])),j=[];
  for(let i=0;i<hand.length;i++){
    const c=hand[i];
    if(isJoker(c))j.push(i);
    else{byRank[c.r].push(i);bySuit[c.s].push(i)}
  }
  const found=new Map(),add=(indices,max)=>{
    if(indices.length<2)return;
    const pool=indices.concat(j);
    for(let local=1;local<1<<pool.length;local++){
      let m=0,nat=0,cards=[];
      for(let pos=0;pos<pool.length;pos++)if(local&(1<<pos)){
        if(cards.length===max){cards=[];break}
        if(pos<indices.length)nat++;
        const i=pool[pos];m|=1<<i;cards.push(hand[i]);
      }
      if(cards.length<3||nat<2||found.has(m))continue;
      const desc=describeMeld(cards);
      if(desc)found.set(m,{mask:m,desc});
    }
  };
  for(const r of byRank)add(r,4);
  for(const s of suits)add(bySuit[s],13);
  return [...found.values()];
}
function openingPlan(cards,required,exact,handRomme){
  const all=(1<<cards.length)-1, needed=required===undefined?0:1<<cards.findIndex(c=>c.id===required),
    opts=candidates(cards), count=new Uint8Array(all+1), dp=Array(all+1).fill(null);
  dp[0]={points:0};
  let bestMask=0;
  for(let m=1;m<=all;m++)count[m]=count[m>>1]+(m&1);
  for(let m=0;m<=all;m++){
    const state=dp[m];if(!state)continue;
    if((!exact||m===all)&&(!needed||(m&needed))&&
      (state.points>=minimumOpening||(m===all&&handRomme))&&
      (count[m]>count[bestMask]||(count[m]===count[bestMask]&&state.points>(dp[bestMask]?.points||0))))bestMask=m;
    for(const option of opts)if(!(m&option.mask)){
      const next=m|option.mask, points=state.points+option.desc.points;
      if(!dp[next]||points>dp[next].points)dp[next]={points,prev:m,desc:option.desc};
    }
  }
  if(!bestMask)return null;
  const melds=[],points=dp[bestMask].points;
  for(let m=bestMask;m;m=dp[m].prev)melds.push(dp[m].desc);
  return {slot:-1,cards:melds.flatMap(m=>m.cards),melds:melds.reverse(),points,opening:true};
}
function extension(g,a,target){
  const m=g.melds[target];
  if(!m)return null;
  const desc=describeMeld(m.cards.concat(a),m.bindings,m.kind);
  return desc?{slot:target,cards:a,desc}:null;
}
function movePlan(g,a,who='Du',target=null){
  const held=g[handKey(who)];
  if(!a.length||new Set(a.map(c=>c.id)).size!==a.length||!a.every(c=>held.some(h=>h.id===c.id)))return null;
  if(!g.opened[who]){
    if(target!==null)return null;
    return openingPlan(a,undefined,true,a.length===held.length);
  }
  const pending=who==='Du'?g.pendingJoker:null;
  if(target!==null)return a.some(c=>c.id===pending)?null:extension(g,a,target);
  const desc=describeMeld(a);
  if(desc)return {slot:-1,cards:a,melds:[desc],points:desc.points};
  if(a.some(c=>c.id===pending))return null;
  for(let i=0;i<g.melds.length;i++){
    const plan=extension(g,a,i);if(plan)return plan;
  }
  return null;
}
function meld(g,who,plan){
  if(!plan)return false;
  const hand=handKey(who),ids=new Set(plan.cards.map(c=>c.id));
  if(!plan.cards.every(c=>g[hand].some(h=>h.id===c.id)))return false;
  if(plan.slot<0){
    for(const desc of plan.melds)g.melds.push({who,cards:desc.cards,bindings:desc.bindings,kind:desc.kind});
  }else{
    const m=g.melds[plan.slot],desc=plan.desc;
    m.cards=desc.cards;m.bindings=desc.bindings;
  }
  if(plan.opening)g.opened[who]=true;
  if(who==='Du'&&plan.slot<0&&ids.has(g.pendingJoker))g.pendingJoker=null;
  g[hand]=g[hand].filter(c=>!ids.has(c.id));
  return true;
}
function swapJoker(g,who,target,cardId){
  if(who!=='Du'||g.phase!=='play'||!g.opened[who]||g.pendingJoker!==null)return null;
  const hand=handKey(who),card=g[hand].find(c=>c.id===cardId),m=g.melds[target];
  if(!card||isJoker(card)||!m)return null;
  const joker=m.cards.find(c=>isJoker(c)&&m.bindings[c.id]&&same(card,m.bindings[c.id]));
  if(!joker)return null;
  const nextHand=g[hand].map(c=>c.id===card.id?joker:c);
  if(!candidates(nextHand).some(({desc})=>desc.cards.some(c=>c.id===joker.id)))return null;
  const desc=describeMeld(m.cards.map(c=>c.id===joker.id?card:c),m.bindings,m.kind);
  if(!desc)return null;
  m.cards=desc.cards;m.bindings=desc.bindings;
  g[hand]=nextHand;
  g.pendingJoker=joker.id;
  return joker;
}
function draw(g,source){
  if(source==='pile')return g.pile.pop();
  if(!g.stock.length&&g.pile.length>1){
    const top=g.pile.pop();g.stock=mix(g.pile,g.rng);g.pile=[top];
  }
  return g.stock.pop();
}
function best(g,hand,required){
  if(!g.opened.Cleo)return openingPlan(hand,required,false,true);
  let best=null;
  const allowed=cards=>required===undefined||cards.some(c=>c.id===required);
  for(const {desc} of candidates(hand)){
    if(allowed(desc.cards)&&(!best||desc.cards.length>best.cards.length))
      best={slot:-1,cards:desc.cards,melds:[desc],points:desc.points};
  }
  // Existing table melds are extended one card at a time; each extension keeps joker meanings.
  for(const c of hand)if(allowed([c])&&!best)
    for(let i=0;i<g.melds.length&&!best;i++)best=extension(g,[c],i);
  return best;
}
function affinity(c,hand,g){
  if(isJoker(c))return 100;
  let n=0;
  for(const x of hand){
    if(c.id===x.id)continue;
    if(c.r===x.r&&c.s!==x.s)n+=4;
    if(c.s===x.s){
      const distance=Math.min(Math.abs(c.r-x.r),Math.abs((c.r===1?14:c.r)-(x.r===1?14:x.r)));
      if(distance===1)n+=3;else if(distance===2)n++;
    }
  }
  if(g.opened.Cleo&&g.melds.some(m=>describeMeld(m.cards.concat(c),m.bindings,m.kind)))n+=5;
  return n;
}
function botTurn(g,level='keen'){
  const relaxed=level==='relaxed', top=g.pile.at(-1),openPlan=top?best(g,[...g.bot,top],top.id):null;
  const usedPile=!!openPlan,card=draw(g,usedPile?'pile':'stock');
  if(!card)return {drawn:false};
  g.bot.push(card);
  let laid=0, plan=openPlan||best(g,g.bot);
  while(plan){
    laid+=plan.cards.length;meld(g,'Cleo',plan);
    if(relaxed||!g.bot.length)break;
    plan=best(g,g.bot);
  }
  if(!g.bot.length)return {drawn:true,laid,win:true,usedPile};
  g.bot.sort((a,b)=>affinity(b,g.bot,g)-affinity(a,g.bot,g)||a.r-b.r);
  const discardIndex=relaxed&&g.bot.length>1&&g.rng()<.5?Math.floor(g.rng()*g.bot.length):g.bot.length-1;
  const [discarded]=g.bot.splice(discardIndex,1);g.pile.push(discarded);
  return {drawn:true,laid,win:!g.bot.length,usedPile,discarded};
}
const api={suits,minimumOpening,deck,deal,kind,meldOrder,describeMeld,movePlan,meld,draw,botTurn,swapJoker,handPoints};
if(typeof module!=='undefined')module.exports=api;else globalThis.Karten=api;
})();
