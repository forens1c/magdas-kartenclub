(()=>{'use strict';
const suits=['heart','diamond','club','spade'];
const deck=()=>suits.flatMap((s,si)=>Array.from({length:13},(_,i)=>({id:si*13+i,s,r:i+1})));
function mix(a,rng){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function randomDeal(rng){const stock=mix(deck(),rng), hand=[],bot=[];for(let i=0;i<7;i++){hand.push(stock.pop());bot.push(stock.pop())}return {hand,bot,stock,pile:[stock.pop()],melds:[],phase:'draw',rng,winner:null,wishUsed:false}}
function rankFor(c,aceHigh){return aceHigh&&c.r===1?14:c.r}
function runOrder(cards){
if(!cards.every(c=>c.s===cards[0].s))return null;
for(const aceHigh of [false,true]){
  const n=[...cards].sort((a,b)=>rankFor(a,aceHigh)-rankFor(b,aceHigh));
  if(n.every((c,i)=>rankFor(c,aceHigh)===rankFor(n[0],aceHigh)+i))return n;
}
return null;
}
function meldOrder(cards){return runOrder(cards)||[...cards].sort((a,b)=>a.r-b.r||suits.indexOf(a.s)-suits.indexOf(b.s))}
function kind(a){if(a.length<3||new Set(a.map(c=>c.id)).size!==a.length)return null;
if(a.length<=4&&a.every(c=>c.r===a[0].r))return 'Gruppe';
return runOrder(a)?'Reihe':null}
function rankDistance(a,b){return Math.min(Math.abs(a.r-b.r),Math.abs(rankFor(a,true)-rankFor(b,true)))}
// Score both hands identically; consider completed melds and partial groups/runs.
function opening(hand){
const n=hand.length, limit=1<<n, completed=[];
for(let m=1;m<limit;m++){const cards=hand.filter((_,i)=>m&(1<<i));if(kind(cards))completed.push({m,n:cards.length})}
const covered=new Array(limit).fill(0);
for(let m=1;m<limit;m++)for(const c of completed)if((m&c.m)===c.m)covered[m]=Math.max(covered[m],c.n+covered[m^c.m]);
let pairs=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=hand[i],b=hand[j];
if(a.r===b.r||(a.s===b.s&&rankDistance(a,b)<=2))pairs++}
return {ready:covered[limit-1],pairs};
}
function openingGap(g){const a=opening(g.hand),b=opening(g.bot);
return {ready:Math.abs(a.ready-b.ready),pairs:Math.abs(a.pairs-b.pairs)}}
function deal(rng=Math.random,level='keen'){
let g=randomDeal(rng);if(level!=='relaxed')return g;
let closest=g,cost=Infinity;
for(let i=0;i<48;i++){
 const gap=openingGap(g), score=gap.ready*10+gap.pairs;
 if(gap.ready<=1&&gap.pairs<=2){g.balancedOpening=true;return g}
 if(score<cost){closest=g;cost=score}
 if(i<47)g=randomDeal(rng);
}
closest.balancedOpening=false;return closest;
}
function movePlan(g,a){if(!a.length)return null;
if(kind(a))return {slot:-1,cards:a};
const slot=g.melds.findIndex(m=>kind(m.cards.concat(a)));
return slot<0?null:{slot,cards:a}}
function meld(g,who,plan){if(plan.slot<0)g.melds.push({who,cards:plan.cards});else g.melds[plan.slot].cards.push(...plan.cards);
const h=who==='Du'?'hand':'bot';const ids=new Set(plan.cards.map(c=>c.id));g[h]=g[h].filter(c=>!ids.has(c.id))}
function draw(g,source){if(source==='pile')return g.pile.pop();
if(!g.stock.length&&g.pile.length>1){let top=g.pile.pop();g.stock=mix(g.pile,g.rng);g.pile=[top]}
return g.stock.pop()}
function best(g,hand,required){let b=null;
for(let mask=1;mask<(1<<hand.length);mask++){
let x=hand.filter((_,i)=>mask&(1<<i));
if(b&&x.length<=b.cards.length)continue;
if(required!==undefined&&!x.some(c=>c.id===required))continue;
const p=movePlan(g,x);if(p)b=p}
return b}
function affinity(c,hand,g){let score=0;for(const x of hand){if(c.id===x.id)continue;if(c.r===x.r)score+=3; if(c.s===x.s){const d=rankDistance(c,x);if(d===1)score+=2;if(d===2)score+=1}}
if(g.melds.some(m=>kind(m.cards.concat(c))))score+=5;
return score}
function botTurn(g,level='keen'){
const relaxed=level==='relaxed', top=g.pile.at(-1);
const openPlan=top?best(g,[...g.bot,top],top.id):null, usedPile=!!openPlan;
const c=draw(g,usedPile?'pile':'stock');if(c)g.bot.push(c);else return {drawn:false};
let laid=0;
if(relaxed){
  // If Cleo took the visible card, the one allowed lay must actually use it.
  const plan=openPlan||best(g,g.bot);
  if(plan){laid=plan.cards.length;meld(g,'Cleo',plan)}
}else{
  let plan;while((plan=best(g,g.bot))){laid+=plan.cards.length;meld(g,'Cleo',plan)}
}
if(!g.bot.length)return {drawn:true,laid,win:true,usedPile};
g.bot.sort((a,b)=>affinity(b,g.bot,g)-affinity(a,g.bot,g)||a.r-b.r);
const discardIndex=relaxed&&g.bot.length>1&&g.rng()<.5?Math.floor(g.rng()*g.bot.length):g.bot.length-1;
const [discarded]=g.bot.splice(discardIndex,1);g.pile.push(discarded);
return {drawn:true,laid,win:!g.bot.length,usedPile,discarded}}
function wishTrade(g,giveId,wantId){if(g.phase!=='play'||g.wishUsed)return null;
const handIndex=g.hand.findIndex(c=>c.id===giveId),stockIndex=g.stock.findIndex(c=>c.id===wantId);
if(handIndex<0||stockIndex<0)return null;
const previous=g.hand[handIndex],expected=g.stock.splice(stockIndex,1)[0];
g.hand[handIndex]=expected;g.stock.unshift(previous);g.wishUsed=true;return expected}
const api={suits,deck,deal,openingGap,kind,meldOrder,movePlan,meld,draw,botTurn,wishTrade};
if(typeof module!=='undefined')module.exports=api;else globalThis.Karten=api;
})();
