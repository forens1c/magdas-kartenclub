(()=>{
'use strict';
const k=globalThis.Karten,audio=globalThis.KartenTon,$=id=>document.getElementById(id);
const level=$('cleoLevel');
try{if(localStorage.getItem('kartenclub-cleo-level')==='keen')level.value='keen'}catch{}
level.onchange=()=>{try{localStorage.setItem('kartenclub-cleo-level',level.value)}catch{}};
const suits={heart:['♥','Herz'],diamond:['♦','Karo'],club:['♣','Kreuz'],spade:['♠','Pik'],joker:['✦','Joker']};
const ranks=['Joker','A','2','3','4','5','6','7','8','9','10','B','D','K'];
const label=c=>c.s==='joker'?'Joker':suits[c.s][1]+' '+({1:'Ass',11:'Bube',12:'Dame',13:'König'}[c.r]||c.r);
const short=c=>c.s==='joker'?'✦':suits[c.s][0]+ranks[c.r];
const face=(c,rep=null)=>'<span class="face classicFace" aria-hidden="true"><span class="cardIndex"><span class="rank">'+ranks[c.r]+'</span><span class="indexSuit">'+suits[c.s][0]+'</span></span><span class="symbol">'+suits[c.s][0]+'</span>'+(rep?'<span class="jokerFor">'+short(rep)+'</span>':'')+'</span>';
let g,selected=new Set(),expanded=new Set(),lastMeldCount=0,timer=0,sortBy=0,message='';
const total={Du:0,Cleo:0}, wins={Du:0,Cleo:0};
let completedRounds=0;
const result=$('result');
const playing=()=>g.phase==='play';
const selection=()=>g.hand.filter(c=>selected.has(c.id));
const mustReuse=()=>g.pendingJoker!=null;
function showResult(){if(g.phase==='over'&&!result.open)result.showModal()}
function finish(w){
  if(g.phase==='over')return;
  audio.play(w==='Du'?'win':'end');
  g.phase='over';g.winner=w;
  const round={Du:0,Cleo:0};
  completedRounds++;
  if(w==='Du'||w==='Cleo'){
    const loser=w==='Du'?'Cleo':'Du';
    round[loser]=k.handPoints(w==='Du'?g.bot:g.hand);
    total[loser]+=round[loser];wins[w]++;
    message=w==='Du'?'Du hast gewonnen, Magda! ✨':'Cleo gewinnt diese Runde.';
  }else message='Unentschieden. Keine Karte mehr zum Nachziehen.';
  $('resultRound').textContent='ERGEBNIS · RUNDE '+completedRounds;
  $('resultTitle').textContent=w==='Du'?'Magda gewinnt!':w==='Cleo'?'Cleo gewinnt!':'Unentschieden';
  $('resultHint').textContent=w==='Remis'?'Keine Karte mehr zum Nachziehen. Diese Runde zählt keine Minuspunkte.':'Das sind Minuspunkte. Weniger ist besser.';
  for(const name of ['Du','Cleo']){
    $('round'+name).textContent=round[name]?'+'+round[name]:'0';
    $('total'+name).textContent=total[name];
    $('result'+name).classList.toggle('roundWinner',name===w);
  }
  $('resultWins').textContent='Rundensiege: Magda '+wins.Du+' · Cleo '+wins.Cleo;
  render();showResult();
}
function drawFrom(src){
  if(g.phase!=='draw')return;
  const c=k.draw(g,src);
  if(!c){if(g.pile.length){message='Der Stapel ist leer. Nimm die Ablagekarte.';render()}else finish('Remis');return}
  audio.play('draw');g.hand.push(c);g.phase='play';message='Gezogen: '+label(c)+'.';render();
}
function updatePick(){
  const a=selection();
  $('meldBtn').disabled=!playing()||!a.length;
  $('discardBtn').disabled=!playing()||a.length!==1||mustReuse();
  for(const el of document.querySelectorAll('.stackActions button')){
    el.disabled=!playing()||!g.opened.Du||(el.dataset.action==='swap'?(mustReuse()||a.length!==1):!a.length);
  }
  $('openingHint').textContent=mustReuse()?'Den getauschten Joker jetzt wieder auslegen.':g.opened.Du?'Eröffnet · Du darfst anlegen.':'Erste Auslage: '+k.minimumOpening+' Punkte.';
  $('hint').textContent=g.phase==='draw'?'Zieh zuerst eine Karte.':g.phase==='bot'?'Cleo ist am Zug.':g.phase==='over'?'Mit „Neu“ spielst du die nächste Runde.':a.length?a.length+' ausgewählt · Antippen, um abzuwählen.':'Tippe eine Karte zum Ablegen oder mehrere zum Auslegen.';
}
function playerMeld(target=null){
  if(!playing())return;
  const p=k.movePlan(g,selection(),'Du',target);
  if(!p){
    message=mustReuse()?'Der getauschte Joker muss in diesem Zug in eine neue gültige Auslage.':!g.opened.Du?'Für die erste Auslage wähle gültige Gruppen oder Reihen mit zusammen mindestens '+k.minimumOpening+' Punkten.':'Die gewählten Karten passen hier nicht.';
    render();return;
  }
  k.meld(g,'Du',p);selected.clear();
  if(!g.hand.length){finish('Du');return}
  audio.play('meld');message=p.slot<0?'Karten ausgelegt.':'Passende Karten angelegt.';render();
}
function playerSwap(target){
  if(!playing()||!g.opened.Du||mustReuse()||selection().length!==1)return;
  const card=k.swapJoker(g,'Du',target,selection()[0].id);
  if(!card){message='Joker-Tausch nicht möglich. Die Karte muss passen und der Joker muss sofort wieder spielbar sein.';render();return}
  selected.clear();selected.add(card.id);audio.play('meld');
  message='Joker getauscht. Spiel ihn in diesem Zug in einer neuen Auslage wieder aus.';render();
}
function render(){
  $('status').textContent=message;
  $('showResult').hidden=g.phase!=='over';
  $('score').textContent='Minuspunkte · Du '+total.Du+' · Cleo '+total.Cleo;
  $('drawBtn').disabled=g.phase!=='draw'||(!g.stock.length&&g.pile.length<=1);
  const t=g.pile.at(-1),b=$('takeBtn');
  b.className='card '+(t?t.s:'blank');b.innerHTML=t?face(t):'–';b.disabled=!t||g.phase!=='draw';b.setAttribute('aria-label',t?'Ablagekarte nehmen: '+label(t):'Ablage leer');
  $('opponentCount').textContent=g.bot.length+' '+(g.bot.length===1?'Karte':'Karten');
  $('opponentCards').replaceChildren(...Array.from({length:Math.min(g.bot.length,7)},()=>document.createElement('i')));
  $('handCount').textContent=g.hand.length+' '+(g.hand.length===1?'Karte':'Karten');
  $('empty').hidden=!!g.melds.length;
  if(g.melds.length>lastMeldCount){expanded.clear();expanded.add(g.melds.length-1)}
  lastMeldCount=g.melds.length;
  $('melds').replaceChildren(...g.melds.map((m,i)=>{
    const info=k.describeMeld(m.cards,m.bindings),cards=info?.cards||k.meldOrder(m.cards,m.bindings);
    const stack=document.createElement('details');stack.className='meld';stack.open=expanded.has(i);
    stack.ontoggle=()=>{if(stack.isConnected)stack.open?expanded.add(i):expanded.delete(i)};
    const summary=document.createElement('summary');summary.setAttribute('aria-label',m.who+': '+cards.map(label).join(', ')+'. Stapel anzeigen');
    const top=document.createElement('span');top.className='meldTop '+color(cards[0]);top.innerHTML=face(cards[0]);top.setAttribute('aria-hidden','true');
    const count=document.createElement('span');count.className='meldCount';count.textContent=m.who+' · '+cards.length;
    summary.append(top,count);stack.append(summary);
    const list=document.createElement('ul');list.className='meldList';list.setAttribute('aria-label','Karten in diesem Stapel');
    cards.forEach((c,j)=>{
      const chip=document.createElement('li');
      const value=c.s==='joker'&&info?.values[j]?info.values[j]:null;
      const name=value?'Joker für '+label(value):label(c);
      chip.className='fanSlot';
      const card=document.createElement('span');card.className='fanCard '+color(c);
      card.innerHTML=face(c,value);
      chip.setAttribute('aria-label',name);chip.title=name;
      chip.append(card);list.append(chip);
    });
    stack.append(list);
    const actions=document.createElement('div');actions.className='stackActions';
    const action=(key,name,fn)=>{
      const el=document.createElement('button');el.className='quiet';el.type='button';el.dataset.action=key;el.textContent=name;el.onclick=()=>fn(i);actions.append(el);
    };
    action('add','Hier anlegen',playerMeld);
    if(cards.some(c=>c.s==='joker'))action('swap','Joker tauschen',playerSwap);
    stack.append(actions);return stack;
  }));
  function color(c){return c.s==='joker'?'joker':['heart','diamond'].includes(c.s)?'red':''}
  const hand=$('hand');hand.replaceChildren(...g.hand.map(c=>{
    const el=document.createElement('button');el.type='button';el.className='card '+c.s;el.innerHTML=face(c);el.setAttribute('aria-label',label(c));el.setAttribute('aria-pressed',selected.has(c.id));el.disabled=!playing();
    el.onclick=()=>{if(!playing())return;if(selected.has(c.id))selected.delete(c.id);else selected.add(c.id);el.setAttribute('aria-pressed',selected.has(c.id));updatePick()};return el;
  }));
  $('sortBtn').disabled=g.phase==='bot';level.disabled=g.phase==='bot';updatePick();
}
function reset(){
  clearTimeout(timer);selected.clear();expanded.clear();lastMeldCount=0;sortBy=0;
  g=k.deal(Math.random,level.value);message='Du bist dran. Zieh eine Karte.';render();
}
$('showResult').onclick=showResult;
$('resultClose').onclick=()=>result.close();
$('nextRound').onclick=()=>{result.close();reset();$('drawBtn').focus()};
$('drawBtn').onclick=()=>drawFrom('stock');$('takeBtn').onclick=()=>drawFrom('pile');
$('newBtn').onclick=()=>{if(g.phase==='over'||window.confirm('Diese Runde beenden und neu austeilen?'))reset()};
const suitIndex=c=>c.s==='joker'?4:k.suits.indexOf(c.s);
const cardRank=c=>c.s==='joker'?15:c.r;
$('sortBtn').onclick=()=>{g.hand.sort(sortBy++%2===0?(a,b)=>suitIndex(a)-suitIndex(b)||cardRank(a)-cardRank(b):(a,b)=>cardRank(a)-cardRank(b)||suitIndex(a)-suitIndex(b));render()};
$('meldBtn').onclick=()=>playerMeld();
$('discardBtn').onclick=()=>{
  if(!playing()||selected.size!==1||mustReuse())return;const [c]=selection();if(!c)return;
  g.hand=g.hand.filter(x=>x.id!==c.id);g.pile.push(c);selected.clear();if(!g.hand.length){finish('Du');return}
  audio.play('discard');g.phase='bot';message='Cleo spielt …';render();timer=setTimeout(()=>{
    const move=k.botTurn(g,level.value);if(!move.drawn){finish('Remis');return}
    if(move.win){finish('Cleo');return}
    audio.play(move.laid?'meld':'discard');g.phase='draw';message=(move.laid?'Cleo hat '+move.laid+' Karten ausgelegt oder angelegt. ':'Cleo legt '+label(move.discarded)+' ab. ')+'Du bist dran.';render();
  },550);
};
const soundBtn=$('soundBtn');
function soundState(){soundBtn.textContent=audio.isOn()?'Ton aus':'Ton an';soundBtn.setAttribute('aria-pressed',String(audio.isOn()))}
soundBtn.onclick=async()=>{if(audio.isOn()){audio.disable()}else if(!(await audio.enable())){message='Der Browser konnte den Ton nicht starten. Das Spiel läuft weiter.';render()}soundState()};
if(!audio.isSupported())soundBtn.hidden=true;
soundState();
$('rulesBtn').onclick=()=>$('rules').showModal();$('closeBtn').onclick=()=>$('rules').close();
reset();})();
