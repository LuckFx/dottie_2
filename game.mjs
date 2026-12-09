import {routes,angle,dist,fresh,tick} from './flight.mjs';
import {painter} from './render.mjs';
const $=id=>document.getElementById(id);
const view=painter($('world'));
let route=routes[0],flight=fresh(route),mode='menu',last=performance.now(),radioUntil=0,ctx=null,flightTone=null;
const held=new Set(), pointers=new Map();
const keys={a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown'};
const time=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
const saveKey='last-light-courier:v1';
let prefs={mute:false,bests:{}};
try{const rec=JSON.parse(localStorage.getItem(saveKey));if(rec&&typeof rec==='object')prefs={mute:rec.mute===true,bests:rec.bests&&typeof rec.bests==='object'?rec.bests:{}};}catch{}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(prefs))}catch{}}
function audio(){
 if (prefs.mute)return;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return; ctx??=new Audio();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  if(!flightTone){const wave=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();wave.type='triangle';wave.frequency.value=45;filter.type='lowpass';filter.frequency.value=95;gain.gain.value=0;wave.connect(filter).connect(gain).connect(ctx.destination);wave.start();flightTone={wave,gain}}
 }catch{}
}
function chime(notes,type='sine',volume=.085){
 if(prefs.mute||!ctx)return;
 const t=ctx.currentTime;
 notes.forEach((f,i)=>{
  const o=ctx.createOscillator(),g=ctx.createGain(),s=t+i*.105;
  o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,s);g.gain.linearRampToValueAtTime(volume,s+.025);g.gain.exponentialRampToValueAtTime(.0001,s+.42);o.connect(g).connect(ctx.destination);o.start(s);o.stop(s+.43);
 });
}
function display(node,value){if(node.textContent!==value)node.textContent=value}
function muteButton(){
 const b=$('mute');display(b,prefs.mute?'×':'♪');b.setAttribute('aria-pressed',String(prefs.mute));b.setAttribute('aria-label',prefs.mute?'Unmute flight audio':'Mute flight audio');
}
function pick(idx,moveFocus=false){
 route=routes[idx];flight=fresh(route);
 const personal=prefs.bests[route.id];
 display($('fine'),route.story+(personal?.score?' Best: '+personal.score.toLocaleString()+' pts in '+time(personal.time)+'.':''));
 const parent=$('routes');parent.replaceChildren();
 for(const r of routes){
  const b=document.createElement('button');b.type='button';b.className='route';b.setAttribute('aria-pressed',String(r.id===idx));
  const tag=document.createElement('small');tag.textContent=r.tag;
  const best=prefs.bests[r.id], label=document.createTextNode(r.name);
  b.append(tag,label);if(best?.score){b.title='Best score '+best.score+' · '+time(best.time)}
  b.addEventListener('click',()=>pick(r.id,true));parent.append(b);
  if(r.id===idx&&moveFocus)b.focus();
 }
}
function controlsVis(active){
 for(const id of ['hud','nav','touch','hint'])$(id).hidden=!active;
 if(!active)$('radio').hidden=true;
}
function resetInputs(){
 held.clear();pointers.clear();
 for(const b of document.querySelectorAll('#touch button'))b.classList.remove('on');
}
function openMenu(){
 mode='menu';resetInputs();controlsVis(false);
 $('panel').hidden=false;$('routes').hidden=false;$('manual').hidden=false;$('secondary').hidden=true;
 display($('eyebrow'),'THE ARCHIPELAGO POST');$('heading').innerHTML='Last Light<br><em>Courier</em>';
 display($('dek'),'The storm has put out the islands. You have the last lanterns and a glider that would rather be going downhill.');
 $('primary').innerHTML='Take flight <span aria-hidden="true" class="out-arrow"></span>';
 pick(route.id);$('primary').focus({preventScroll:true});
}
function resume(){
 mode='flight';resetInputs();controlsVis(true);$('panel').hidden=true;$('pause').focus({preventScroll:true});audio();
}
function launch(){
 flight=fresh(route);resume();
 radio('Dispatch: fly through '+route.stops[0].name+'’s lantern ring.',4.5);
 chime([392,523.25], 'triangle',.04);
}
function pause(){
 if(mode!=='flight')return;
 mode='paused';resetInputs();controlsVis(false);
 $('panel').hidden=false;$('routes').hidden=true;$('manual').hidden=false;$('secondary').hidden=false;
 display($('eyebrow'),'FLIGHT ON HOLD');$('heading').innerHTML='A moment<br><em>of calm</em>';
 display($('dek'), 'Your storm clock is stopped. '+flight.goal+' of '+route.stops.length+' lights delivered.');
 $('primary').innerHTML='Resume flight <span aria-hidden="true" class="out-arrow"></span>';
 display($('fine'),'Esc or P also resumes. Returning to the route board ends this flight.');$('primary').focus({preventScroll:true});
}
function radio(note,sec=3){
 display($('radio'),note);$('radio').hidden=false;radioUntil=flight.elapsed+sec;
}
function settle(){
 const won=flight.done==='won', current=prefs.bests[route.id];
 const record=won&&(!current||flight.score>current.score);
 if(record){prefs.bests[route.id]={score:flight.score,time:flight.elapsed};save();}
 mode='results';resetInputs();controlsVis(false);
 $('panel').hidden=false;$('routes').hidden=true;$('manual').hidden=true;$('secondary').hidden=false;
 display($('eyebrow'),won?'DISPATCH COMPLETE':'FLIGHT ENDED');
 $('heading').innerHTML=won?'Lights<br><em>in the dark.</em>':'Lost to<br><em>the fog.</em>';
 const medal=flight.score>=route.medals[1]?'Gold dispatch':flight.score>=route.medals[0]?'Silver dispatch':'Bronze dispatch';
 const detail=[flight.goal+' / '+route.stops.length+' deliveries',flight.coins+' wind spark'+(flight.coins===1?'':'s'),time(flight.elapsed)+' flight time'];
 display($('dek'),detail.join(' · '));
 $('primary').innerHTML='Fly again <span aria-hidden="true" class="out-arrow"></span>';
 display($('fine'),won?medal+' · '+flight.score.toLocaleString()+' pts'+(record?' · New route record':'')+(medal!=='Gold dispatch'?' · Gold at '+route.medals[1].toLocaleString():''):'On the next run: dive to build speed and ride the green ribbons for lift.');
 $('primary').focus({preventScroll:true});
}
function updateHUD(){
 const p=flight.p,r=flight.route,t=r.stops[flight.goal];if(!t)return;
 display($('progress'),flight.goal+' / '+r.stops.length);
 display($('timer'),time(flight.remaining));$('timer').classList.toggle('danger',flight.remaining<16);
 display($('speed'),Math.round(p.v)+' kt');
 const bear=angle(Math.atan2(t.x-p.x,t.z-p.z)-p.yaw),distance=dist(t,p),alt=t.y-p.y;
 $('pointer').style.transform='rotate('+bear+'rad)';
 display($('target'),t.name.toUpperCase()+'  ·  '+Math.round(distance)+' m'+(alt>13?'  ↑':alt< -13?'  ↓':''));
 const next=r.stops[flight.goal+1];
 display($('next'),distance<115&&Math.abs(bear)>1.65?'RING BEHIND YOU · BANK TO TURN':distance<85&&next?'THEN '+next.name.toUpperCase():'');
 display($('hint'),flight.gust>0?'UPDRAFT  ·  free lift + speed':distance<86?'FLY THROUGH THE GOLD RING':'↑ Climb  ·  ↓ Dive for speed  ·  Green ribbons lift');
 if(flight.elapsed>=radioUntil)$('radio').hidden=true;
}
$('primary').addEventListener('click',()=>mode==='paused'?resume():launch());
$('secondary').addEventListener('click',openMenu);
$('pause').addEventListener('click',pause);
$('mute').addEventListener('click',()=>{prefs.mute=!prefs.mute;save();muteButton();audio()});
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const key=keys[e.key]??keys[e.key.toLowerCase()];
 if(key&&mode==='flight'){e.preventDefault();held.add(key);}
 if(!e.repeat&&['Escape','p','P'].includes(e.key)&&(mode==='flight'||mode==='paused')){e.preventDefault();mode==='paused'?resume():pause();}
});
window.addEventListener('keyup',e=>{const key=keys[e.key]??keys[e.key.toLowerCase()];if(key)held.delete(key)});
window.addEventListener('blur',()=>{if(mode==='flight')pause();else resetInputs()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='flight')pause()});
for(const b of document.querySelectorAll('#touch button')){
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(mode!=='flight')return;b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.key);b.classList.add('on')});
 const up=e=>{pointers.delete(e.pointerId);if(![...pointers.values()].includes(b.dataset.key))b.classList.remove('on')};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,up);
}
function loop(t){
 const dt=Math.min(.042,Math.max(0,(t-last)/1000));last=t;
 if(mode==='flight'){
  const control = k=>held.has(k)||[...pointers.values()].includes(k)?1:0;
  tick(flight,{turn:control('ArrowRight')-control('ArrowLeft'),pitch:control('ArrowUp')-control('ArrowDown')},dt);
  for(const e of flight.events.splice(0)){
   if(e.kind==='stop'){radio(e.name+' is lit. '+(flight.done?'Last lantern delivered.':'Storm clock +'+route.bonus+' seconds.'));chime(flight.done?[523,659,784,1047]:[523,659,784]);}
   if(e.kind==='coin'){radio('Wind spark recovered · +3 seconds');chime([660,880],'triangle',.05)}
   if(e.kind==='bump'){radio('Hard scrape · −5 seconds. Climb to clear the rocks.');chime([129,81],'triangle',.09)}
   if(e.kind==='lost')chime([392,293.66,196],'triangle',.055);
  }
  updateHUD();
  if(flight.done)settle();
 }
 if(flightTone&&ctx){flightTone.wave.frequency.setTargetAtTime(27+flight.p.v*.78,ctx.currentTime,.12);flightTone.gain.gain.setTargetAtTime(mode==='flight'&&!prefs.mute?.018:0,ctx.currentTime,.1)}
 view.frame(flight,mode,dt);requestAnimationFrame(loop);
}
muteButton();pick(0);requestAnimationFrame(loop);
