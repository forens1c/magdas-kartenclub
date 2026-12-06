(()=>{'use strict';
const k=globalThis.Karten, audio=globalThis.KartenTon, $=id=>document.getElementById(id);
const levelSelect=$('cleoLevel');
try{if(localStorage.getItem('kartenclub-cleo-level')==='keen')levelSelect.value='keen'}catch{}
levelSelect.onchange=()=>{try{localStorage.setItem('kartenclub-cleo-level',levelSelect.value)}catch{}};
const suits={heart:['♥','Herz'],diamond:['♦','Karo'],club:['♣','Kreuz'],spade:['♠','Pik']};
const ranks=['','A','2','3','4','5','6','7','8','9','10','B','D','K'];
let g,selected=new Set(),timer=0,sortBy=0,message='',cheat=false;
const label=c=>suits[c.s][1]+' '+({1:'Ass',11:'Bube',12:'Dame',13:'König'}[c.r]||c.r);
const short=c=>suits[c.s][0]+ranks[c.r];
function face(c){return '<span class="face" aria-hidden="true"><span class="rank">'+ranks[c.r]+'</span><span class="symbol">'+suits[c.s][0]+'</span></span>'}
function finish(w){audio.play(w==='Du'?'win':'end');g.phase='over';g.winner=w;message=w==='Du'?'Du hast gewonnen, Magda! ✨':w==='Cleo'?'Cleo gewinnt diese Runde. Noch eine?':'Unentschieden. Keine Karte mehr zum Nachziehen.';render()}
function drawFrom(src){
if(g.phase!=='draw')return;
const c=k.draw(g,src);if(!c){if(g.pile.length){message='Der Stapel ist leer. Nimm die Ablagekarte.';render()}else finish('Remis');return}
audio.play('draw');g.hand.push(c);g.phase='play';message='Gezogen: '+label(c)+'.';render();

}
function selection(){return g.hand.filter(c=>selected.has(c.id))}
function updatePick(){
const a=selection();$('meldBtn').disabled=g.phase!=='play'||!a.length;$('discardBtn').disabled=g.phase!=='play'||a.length!==1;
$('cheatBtn').textContent='✦ Schummeln: '+(cheat?'an':'aus');
$('cheatBtn').setAttribute('aria-pressed',String(cheat));
$('wishBtn').hidden=!cheat;$('cheatHint').hidden=!cheat;
$('wishBtn').disabled=!cheat||g.phase!=='play'||a.length!==1||g.wishUsed||!g.stock.length;
$('cheatHint').textContent=g.wishUsed?'Wunschkarte für diese Runde schon genutzt.':!g.stock.length?'Keine Wunschkarte mehr im Nachziehstapel.':g.phase!=='play'?'Erst ziehen, dann eine Handkarte auswählen.':a.length!==1?'Wähle genau eine Handkarte zum Tauschen.':'Tausche sie gegen eine Karte aus dem Stapel.';
$('hint').textContent=g.phase==='draw'?'Zieh zuerst eine Karte.':g.phase==='bot'?'Cleo ist am Zug.':g.phase==='over'?'Mit „Neu“ spielst du die nächste Runde.':a.length?a.length+' ausgewählt · Antippen, um abzuwählen.':'Tippe eine Karte zum Ablegen oder mehrere zum Auslegen.';
}
function render(){
$('status').textContent=message;
$('drawBtn').disabled=g.phase!=='draw'||(!g.stock.length&&g.pile.length<=1);
const t=g.pile.at(-1), b=$('takeBtn');b.className='card '+(t?t.s:'blank');b.innerHTML=t?face(t):'–';b.disabled=!t||g.phase!=='draw';b.setAttribute('aria-label',t?'Ablagekarte nehmen: '+label(t):'Ablage leer');
$('opponentCount').textContent=g.bot.length+' '+(g.bot.length===1?'Karte':'Karten');$('opponentCards').replaceChildren(...Array.from({length:g.bot.length},()=>document.createElement('i')));
$('handCount').textContent=g.hand.length+' '+(g.hand.length===1?'Karte':'Karten');
$('empty').hidden=!!g.melds.length;$('melds').replaceChildren(...g.melds.map(m=>{
const div=document.createElement('div');div.className='meld';div.setAttribute('aria-label',m.who+': '+m.cards.map(label).join(', '));
const who=document.createElement('span');who.textContent=m.who;div.append(who);
for(const c of [...m.cards].sort((a,b)=>a.r-b.r||k.suits.indexOf(a.s)-k.suits.indexOf(b.s))){const chip=document.createElement('span');chip.className='chip '+(['heart','diamond'].includes(c.s)?'red':'');chip.textContent=short(c);div.append(chip)}return div}));
const hand=$('hand'), left=hand.scrollLeft;hand.replaceChildren(...g.hand.map(c=>{
const el=document.createElement('button');el.type='button';el.className='card '+c.s;el.innerHTML=face(c);el.setAttribute('aria-label',label(c));el.setAttribute('aria-pressed',selected.has(c.id));el.disabled=g.phase!=='play';
el.onclick=()=>{if(g.phase!=='play')return;if(selected.has(c.id))selected.delete(c.id);else selected.add(c.id);el.setAttribute('aria-pressed',selected.has(c.id));updatePick()};return el}));
hand.scrollLeft=left; $('sortBtn').disabled=g.phase==='bot';levelSelect.disabled=g.phase==='bot';updatePick();
}
function reset(){clearTimeout(timer);selected.clear();g=k.deal(Math.random,levelSelect.value);sortBy=0;message=g.balancedOpening?'Ausgeglichen ausgeteilt. Zieh eine Karte.':'Du bist dran. Zieh eine Karte.';render();$('hand').scrollLeft=0;}
$('drawBtn').onclick=()=>drawFrom('stock');$('takeBtn').onclick=()=>drawFrom('pile');
$('newBtn').onclick=()=>{if(g.phase==='over'||window.confirm('Diese Runde beenden und neu austeilen?'))reset()};
$('sortBtn').onclick=()=>{g.hand.sort(sortBy++%2===0?(a,b)=>k.suits.indexOf(a.s)-k.suits.indexOf(b.s)||a.r-b.r:(a,b)=>a.r-b.r||k.suits.indexOf(a.s)-k.suits.indexOf(b.s));render();$('hand').scrollLeft=0};
$('meldBtn').onclick=()=>{if(g.phase!=='play')return;const p=k.movePlan(g,selection());if(!p){message='Das passt noch nicht zu einer Gruppe oder Reihe.';render();return}
k.meld(g,'Du',p);selected.clear();if(!g.hand.length){finish('Du');return} audio.play('meld'); message=p.slot<0?'Gruppe oder Reihe ausgelegt.':'Passende Karten angelegt.';render()};
$('discardBtn').onclick=()=>{if(g.phase!=='play'||selected.size!==1)return;const [c]=selection();if(!c)return;
g.hand=g.hand.filter(x=>x.id!==c.id);g.pile.push(c);selected.clear();if(!g.hand.length){finish('Du');return}
audio.play('discard');g.phase='bot';message='Cleo spielt …';render();timer=setTimeout(()=>{
const move=k.botTurn(g,levelSelect.value);if(!move.drawn){finish('Remis');return}
if(move.win){finish('Cleo');return}
audio.play(move.laid?'meld':'discard');g.phase='draw';message=(move.laid?'Cleo hat '+move.laid+' Karten ausgelegt oder angelegt. ':'Cleo legt '+label(move.discarded)+' ab. ')+'Du bist dran.';render()
},550)};
const wishDialog=$('wishDialog'), wishChoice=$('wishChoice');
$('cheatBtn').onclick=()=>{cheat=!cheat;updatePick()};
$('wishBtn').onclick=()=>{
 if(!cheat||g.wishUsed||g.phase!=='play'||selection().length!==1||!g.stock.length)return;
 $('wishOld').textContent='Du gibst ab: '+label(selection()[0])+'.';
 const hint=new Option('Wunschkarte wählen','',true,true);hint.disabled=true;
 wishChoice.replaceChildren(hint,...[...g.stock].sort((a,b)=>k.suits.indexOf(a.s)-k.suits.indexOf(b.s)||a.r-b.r).map(c=>new Option(label(c),String(c.id))));
 wishDialog.showModal();
};
$('cancelWish').onclick=()=>wishDialog.close();
$('wishForm').onsubmit=e=>{
 e.preventDefault();const choice=wishChoice.value,[given]=selection();
 if(!cheat||!given||!choice)return;
 const got=k.wishTrade(g,given.id,Number(choice));if(!got)return;
 wishDialog.close();selected.clear();audio.play('meld');message='Wunschkarte getauscht: '+label(got)+'. Du bleibst am Zug.';render();
};
const soundBtn=$('soundBtn');
function soundState(){soundBtn.textContent=audio.isOn()?'Ton aus':'Ton an';soundBtn.setAttribute('aria-pressed',String(audio.isOn()))}
soundBtn.onclick=async()=>{if(audio.isOn()){audio.disable()}else if(!(await audio.enable())){message='Der Browser konnte den Ton nicht starten. Das Spiel läuft weiter.';render()}soundState()};
if(!audio.isSupported())soundBtn.hidden=true;
soundState();
$('rulesBtn').onclick=()=>$('rules').showModal();$('closeBtn').onclick=()=>$('rules').close();
reset();})();
