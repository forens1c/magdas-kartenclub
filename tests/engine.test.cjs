const assert=require('node:assert/strict');
const test=require('node:test');
const k=require('../game.js');
const deck=k.deck();
const c=(s,r,copy=0)=>deck.filter(c=>c.s===s&&c.r===r)[copy];
const [H,D,C,S]=k.suits, J=c('joker',0),J2=c('joker',0,1);
const handState=(hand,opened=false)=>({...k.deal(),hand,opened:{Du:opened,Cleo:false},phase:'play'});
const keep=c(D,12);
function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
test('104 naturals, 6 jokers, distinct copies, 13 each and a stock of 83',()=>{
 const g=k.deal(seeded(23));
 const all=[...g.hand,...g.bot,...g.pile,...g.stock];
 assert.equal(all.length,110);
 assert.equal(new Set(all.map(c=>c.id)).size,110);
 assert.equal(all.filter(c=>c.s==='joker').length,6);
 assert.equal(g.hand.length,13);assert.equal(g.bot.length,13);assert.equal(g.stock.length,83);
 assert.equal(new Set(all.map(c=>c.s+' '+c.r)).size,53);
});
test('aces are low or high, never wrap, and repeated suits are invalid in groups',()=>{
 assert.equal(k.kind([c(H,1),c(H,2),c(H,3)]),'Reihe');
 assert.equal(k.describeMeld([c(H,1),c(H,2),c(H,3)]).points,6);
 assert.equal(k.describeMeld([c(H,12),c(H,13),c(H,1)]).points,31);
 assert.equal(k.kind([c(H,13),c(H,1),c(H,2)]),null);
 assert.equal(k.kind([c(H,9),c(H,9,1),c(C,9)]),null);
 assert.equal(k.kind([c(H,9),c(C,9),c(D,9)]),'Gruppe');
});
test('opening combines disjoint melds, rejects 39 points, permits exact 40',()=>{
 const below=[c(H,6),c(D,6),c(C,6),c(H,7),c(D,7),c(C,7)];
 const enough=[c(H,2),c(H,3),c(H,4),c(D,12),c(D,13),c(D,1)];
 const g=handState([...below,...enough,keep].filter((c,i,a)=>a.findIndex(x=>x.id===c.id)===i));
 assert.equal(k.movePlan(g,below),null);
 const plan=k.movePlan(g,enough);assert.equal(plan.points,40);assert.equal(plan.melds.length,2);
 assert.equal(k.meld(g,'Du',plan),true);assert.equal(g.opened.Du,true);
 assert.equal(g.melds.length,2);
});
test('Hand-Rommé exception uses all held cards immediately; normal first meld cannot attach',()=>{
 const a=[c(H,1),c(H,2),c(H,3)],g=handState(a);
 assert.equal(k.movePlan(g,a).points,6);
 assert.equal(k.movePlan(g,a,'Du',0),null);
 g.hand.push(keep);assert.equal(k.movePlan(g,a),null);
});
test('joker is bound to the missing card, moves only with valid same-turn reuse',()=>{
 const start=[c(C,4),J,c(C,6)], desc=k.describeMeld(start);
 assert.equal(desc.kind,'Reihe');assert.deepEqual(desc.bindings[J.id],{s:C,r:5});
 const g=handState([c(C,5),c(H,9),c(S,9)],true);
 g.melds.push({who:'Cleo',cards:desc.cards,bindings:desc.bindings,kind:desc.kind});
 assert.equal(k.movePlan(g,[c(C,5)],'Du',0),null);
 assert.equal(k.swapJoker(g,'Du',0,c(C,5).id),J);
 assert.equal(g.pendingJoker,J.id);
 assert.equal(k.movePlan(g,[J],'Du',0),null);
 const p=k.movePlan(g,g.hand);assert.equal(k.meld(g,'Du',p),true);
 assert.equal(g.pendingJoker,null);assert.equal(g.hand.length,0);
 assert.equal(g.melds[0].cards[1],c(C,5));
 assert.equal(k.handPoints([J,J2,c(D,1),c(H,13),c(S,7)]),68);
});
test('cannot swap joker if no new valid meld can reuse it',()=>{
 const desc=k.describeMeld([c(C,4),J,c(C,6)]);
 const g=handState([c(C,5),c(D,3)],true);
 g.melds.push({...desc,who:'Cleo'});
 assert.equal(k.swapJoker(g,'Du',0,c(C,5).id),null);
 assert.equal(g.pendingJoker,null);assert.equal(g.hand.length,2);
});
test('Cleo can use an open card in a qualifying opening, which must actually be laid',()=>{
 const g=k.deal(seeded(121));
 const top=c(D,1);
 g.bot=[c(H,2),c(H,3),c(H,4),c(D,12),c(D,13),c(S,8)];
 g.pile=[top];
 const r=k.botTurn(g,'relaxed');
 assert.equal(r.usedPile,true);assert.equal(r.laid,6);assert.equal(r.win,true);
 assert.equal(g.opened.Cleo,true);assert.ok(g.melds.some(m=>m.cards.includes(top)));
});
test('simulated Cleo games preserve every unique card; no phantom draws',()=>{
 for(let i=1;i<=200;i++){
  const g=k.deal(seeded(i)), ids=()=>[...g.hand,...g.bot,...g.pile,...g.stock,...g.melds.flatMap(m=>m.cards)].map(c=>c.id);
  for(let turn=0;turn<40;turn++){
   const move=k.botTurn(g,i%2?'relaxed':'keen');
   assert.equal(ids().length,110);assert.equal(new Set(ids()).size,110);
   if(!move.drawn||move.win)break;
   const playerDraw=k.draw(g,'stock');
   if(playerDraw)g.pile.push(playerDraw);
  }
 }
});
