export const TAU=Math.PI*2;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const angle=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const routes=[
 {name:'Harbor Letter',tag:'01 · FIRST POST',time:47,bonus:6,radius:29,medals:[3450,3890],story:'A warm-up along the lee shore. Wide rings and a generous storm clock.',colors:['#122941','#5e626f','#dfa482','#456e76'],stops:[
  ['Wickhouse',18,66,280],['Ebb School',174,91,525],['Bell Reef',75,112,800],['Blue Customs',-132,68,1060],['Far Beacon',-36,80,1385]]},
 {name:'Glasswater',tag:'02 · CROSSWIND',time:42,bonus:4,radius:25,medals:[4000,4500],story:'Tall terraces, sharp turns and a sideways wind. Read the next light before you reach this one.',colors:['#152b46','#656884','#efad97','#577b80'],stops:[
  ['Wind Stair',105,82,255],['Orchard Roof',282,124,467],['Tea Buoy',137,86,715],['Nacre Kiln',-118,128,805],['Sleeper Pier',-310,87,1044],['Twin Beacon',-82,115,1280]]},
 {name:'The Black Post',tag:'03 · NIGHT MAIL',time:37,bonus:4,radius:21,medals:[4480,5100],story:'The long night run. Narrow rings, late drops and no spare minutes unless you earn them.',colors:['#142238','#484661','#d38077','#455777'],stops:[
  ['Longhook',-120,64,245],['The Bell',-281,118,478],['Marsh Archive',-69,70,609],['Hammer House',163,114,713],['Lower Sister',210,67,987],['Candle End',-12,96,1163],['Last Light',-207,132,1420]]}
].map((r,i)=>({...r,id:i,stops:r.stops.map(([name,x,y,z],i)=>({name,x,y,z,i}))}));
export function seed(i){return ()=>{i=(Math.imul(i,1664525)+1013904223)|0;return (i>>>0)/4294967296}}
export function buildWorld(r){
 const random=seed(92431+123*r.id),islands=[],drafts=[],coins=[];
 const start={x:0,y:61,z:0};
 for(const [i,s] of r.stops.entries()){
  const prev=r.stops[i-1]??start,next=r.stops[i+1]??s;
  const hx=next.x-prev.x,hz=next.z-prev.z,h=Math.hypot(hx,hz)||1;
  s.turn=Math.atan2(hx,hz);
  islands.push({x:s.x+hz/h*(i%2?34:-34),z:s.z-hx/h*(i%2?34:-34),top:s.y-34,r:40+random()*15,flavor:i,named:s});
  const mid={x:(s.x+prev.x)/2,y:(s.y+prev.y)/2,z:(s.z+prev.z)/2};
  const go=Math.hypot(s.x-prev.x,s.z-prev.z),side=(i%2?1:-1)*36;
  const wx=(s.z-prev.z)/go,wz=-(s.x-prev.x)/go;
  coins.push({x:mid.x+wx*side,y:mid.y+7,z:mid.z+wz*side,leg:i,id:i});
  drafts.push({x:mid.x+wx*side*1.35,y:mid.y-9,z:mid.z+wz*side*1.35,leg:i});
 }
 for(let i=0;i<30;i++){
  const x=(random()-.5)*1900,z=random()*1980-120,radius=18+random()*55,top=10+random()*50;
  if(r.stops.some(s=>Math.hypot(x-s.x,z-s.z)<radius+65)||Math.hypot(x,z)<130)continue;
  // Never create a surprise rock in the direct corridor.
  let p=start;
  if(r.stops.some(q=>{const ax=q.x-p.x,az=q.z-p.z,t=clamp(((x-p.x)*ax+(z-p.z)*az)/(ax*ax+az*az),0,1);
   const intersects=Math.hypot(x-p.x-t*ax,z-p.z-t*az)<radius+50;p=q;return intersects}))continue;
  islands.push({x,z,top,r:radius,flavor:i});
 }
 islands.sort((a,b)=>a.z-b.z);
 return {islands,drafts,coins};
}
export function fresh(r){
 return {route:r,world:buildWorld(r),p:{x:0,y:61,z:0,yaw:0,bank:0,v:42,vy:0},elapsed:0,remaining:r.time,goal:0,score:0,coins:0,bump:0,gust:0,penalty:0,done:null,events:[],taken:new Set()};
}
function crosses(a,b,s,r){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,den=x*x+y*y+z*z;
 const t=den?clamp(((s.x-a.x)*x+(s.y-a.y)*y+(s.z-a.z)*z)/den,0,1):0;
 return Math.hypot(s.x-a.x-t*x,s.y-a.y-t*y,s.z-a.z-t*z)<r;
}
export function crossesGate(a,b,gate,radius){
 // The drawn ring uses the horizontal tangent (cos(turn), -sin(turn)).
 // Its normal is therefore (sin(turn), cos(turn)) in the XZ plane.
 const nx=Math.sin(gate.turn),nz=Math.cos(gate.turn);
 const offset=p=>(p.x-gate.x)*nx+(p.z-gate.z)*nz;
 const from=offset(a),to=offset(b);
 if(!((from<0&&to>=0)||(from>0&&to<=0)))return false;
 const t=from/(from-to);
 const x=a.x+(b.x-a.x)*t-gate.x,y=a.y+(b.y-a.y)*t-gate.y,z=a.z+(b.z-a.z)*t-gate.z;
 // Less forgiveness than the thickness of the visible gold rim.
 return Math.hypot(x,y,z)<=radius+.6;
}
export function tick(f,input,dt){
 if(f.done||dt<=0)return;
 const {p,route}=f, old={x:p.x,y:p.y,z:p.z};
 f.elapsed+=dt; f.remaining-=dt;
 f.bump=Math.max(0,f.bump-dt);f.gust=Math.max(0,f.gust-dt);
 const turn=clamp(input.turn||0,-1,1), pitch=clamp(input.pitch||0,-1,1);
 const draft=f.world.drafts.find(a=>Math.hypot(p.x-a.x,p.z-a.z)<24&&Math.abs(p.y-a.y)<30);
 if(draft)f.gust=.68;
 p.bank=damp(p.bank,turn*.56,5.6,dt);
 p.yaw=angle(p.yaw+turn*(1.46-p.v*.008)*dt);
 p.v=damp(p.v,43-pitch*19+(f.gust>0?13:0),pitch<0?2.1:1.4,dt);
 p.vy=damp(p.vy,pitch*(pitch>0?26:32)+(f.gust>0?10:0),3.7,dt);
 p.y+=p.vy*dt;
 const wind=(route.id+0.2)*Math.sin(f.elapsed*.47+p.z*.013)*1.7;
 p.x+=(Math.sin(p.yaw)*p.v+wind)*dt; p.z+=Math.cos(p.yaw)*p.v*dt;
 p.y=clamp(p.y,12,190);
 if(p.y===12||p.y===190)p.vy*=.78;
 const hit=f.world.islands.find(a=>p.y<a.top+3&&Math.hypot(p.x-a.x,p.z-a.z)<a.r*.65);
 const scrape=(hit||p.y<14)&&f.bump===0;
 if(scrape){
  f.bump=2.3;f.remaining-=5;f.penalty+=1;
  if(hit){
   const dx=p.x-hit.x,dz=p.z-hit.z,d=Math.hypot(dx,dz)||1;
   p.x=hit.x+dx/d*(hit.r*.85);p.z=hit.z+dz/d*(hit.r*.85);
  }
  p.y=Math.max(p.y+14,hit?hit.top+10:37);p.v=34;p.vy=1;
  f.events.push({kind:'bump'});
 }
 const coin=f.world.coins[f.goal];
 if(coin&&!f.taken.has(coin.id)&&crosses(old,p,coin,13)){
  f.taken.add(coin.id);f.coins++;f.score+=150;f.remaining+=3;f.events.push({kind:'coin'});
 }
 const s=route.stops[f.goal];
 if(s&&!scrape&&crossesGate(old,p,s,route.radius)){
  f.remaining+=route.bonus;
  f.score+=500+Math.round(p.v)*3;
  f.goal++;f.events.push({kind:'stop',name:s.name});
  if(f.goal===route.stops.length){f.done='won';f.score+=Math.max(0,Math.floor(f.remaining))*12;return;}
 }
 if(f.remaining<=0){f.remaining=0;f.done='lost';f.events.push({kind:'lost'});}
}
