(()=>{'use strict';
let ctx=null,on=false;
const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
const cues={draw:[[440,0,.065],[590,.035,.07]],discard:[[261,0,.075]],meld:[[392,0,.12],[523,.04,.14],[659,.085,.14]],win:[[523,0,.15],[659,.09,.16],[784,.18,.16],[1047,.27,.25]],end:[[392,0,.15],[329,.11,.22]],preview:[[523,0,.08],[659,.05,.1]]};
function emit(name){if(!on||!ctx||ctx.state!=='running')return;
const start=ctx.currentTime;
for(const [freq,offset,len] of cues[name]||[]){const tone=ctx.createOscillator(), vol=ctx.createGain(),t=start+offset;
tone.type='sine';tone.frequency.value=freq;vol.gain.setValueAtTime(.0001,t);vol.gain.linearRampToValueAtTime(.065,t+.011);vol.gain.exponentialRampToValueAtTime(.0001,t+len);
tone.connect(vol);vol.connect(ctx.destination);tone.start(t);tone.stop(t+len+.02);
tone.onended=()=>{tone.disconnect();vol.disconnect()};}}
async function enable(){if(!AC)return false;
try{ctx=ctx||new AC();await ctx.resume();on=ctx.state==='running';if(on)emit('preview');return on}catch{on=false;return false}}
function disable(){on=false;if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})}
function play(name){if(!on||!ctx)return;if(ctx.state==='running'){emit(name);return}ctx.resume().then(()=>emit(name)).catch(()=>{})}
globalThis.KartenTon={enable,disable,play,isOn:()=>on,isSupported:()=>!!AC};
})();
