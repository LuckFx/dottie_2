import {clamp,seed,TAU,angle,damp} from './flight.mjs';
const world=(x,y,z)=>({x,y,z});
const rock=[
 ['#33394c','#5c6270','#9b9f82','#ddd8ae'],
 ['#35434f','#516876','#7b988f','#cdd9a9'],
 ['#4c4350','#705861','#ac8c7c','#e4bc96'],
 ['#283e4a','#4a626b','#6d928b','#b6cba3']
];
const village=['#ffe2a3','#e09577','#e6b590','#f4be78','#dd947e'];
const rgb=(s)=>s.length===4?[...s.slice(1)].map(c=>parseInt(c+c,16)):[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
function mix(a,b,t){const p=rgb(a),q=rgb(b);return 'rgb('+p.map((x,i)=>Math.round(x+(q[i]-x)*t)).join(',')+')'}
export function painter(canvas){
 const ctx=canvas.getContext('2d',{alpha:false});
 let W=1,H=1,F=1,D=1,cx=0,cy=0,eye,sy=0,cyaw=1,cp=1,sp=0,queue=[];
 let camYaw=0,camRoll=0,lastX=0,lastY=0,lastZ=0,lastYaw=0,lastMode='', clock=0, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const mot=matchMedia('(prefers-reduced-motion: reduce)');mot.addEventListener?.('change',()=>reduced=mot.matches);
 function resize(){
  const r=canvas.getBoundingClientRect();D=Math.min(2,window.devicePixelRatio||1);W=r.width;H=r.height;
  const w=Math.max(1,Math.round(W*D)),h=Math.max(1,Math.round(H*D));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.setTransform(D,0,0,D,0,0);
  F=Math.min(W*.85,H*.9); cx=W*.5;cy=H*.49;
 }
 window.addEventListener('resize',resize);resize();
 function xyz(v){
  const x=v.x-eye.x,y=v.y-eye.y,z=v.z-eye.z,a=x*cyaw-z*sy,b=x*sy+z*cyaw;
  return {x:a,y:y*cp-b*sp,z:b*cp+y*sp};
 }
 function xy(p){
  const u=p.x*F/p.z,v=-p.y*F/p.z,cr=Math.cos(camRoll),sr=Math.sin(camRoll);
  return [cx+u*cr-v*sr,cy+u*sr+v*cr,p.z];
 }
 function project(p){const v=xyz(p);return v.z>4?xy(v):null}
 function clip(vs){
  const out=[];
  let a=vs.at(-1),aIn=a.z>=4;
  for(const b of vs){const bIn=b.z>=4;
   if(aIn!==bIn){const t=(4-a.z)/(b.z-a.z);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:4});}
   if(bIn)out.push(b);
   a=b;aIn=bIn;
  }
  return out;
 }
 function trace(pts,close=true){
  ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);if(close)ctx.closePath();
 }
 function poly(vs,fill,stroke,width=1,bias=0){
  const view=vs.map(xyz),near=clip(view),pts=near.map(xy);if(pts.length<3)return;
  if(pts.every(p=>p[0]<-50)||pts.every(p=>p[0]>W+50)||pts.every(p=>p[1]<-50)||pts.every(p=>p[1]>H+50))return;
  queue.push({depth:view.reduce((s,p)=>s+p.z,0)/view.length+bias,pts,fill,stroke,width});
 }
 function line(a,b,stroke,width=1){const va=xyz(a),vb=xyz(b);if(va.z<4&&vb.z<4)return;
  const r=va.z<4?va:vb.z<4?vb:null;if(r){const good=r===va?vb:va,t=(4-r.z)/(good.z-r.z);r.x+=(good.x-r.x)*t;r.y+=(good.y-r.y)*t;r.z=4;}
  queue.push({depth:(va.z+vb.z)/2,pts:[xy(va),xy(vb)],stroke,width});
 }
 function paint(){
  queue.sort((a,b)=>b.depth-a.depth);
  for(const o of queue){
   trace(o.pts,!!o.fill);if(o.fill){ctx.fillStyle=o.fill;ctx.fill()}
   if(o.stroke){ctx.strokeStyle=o.stroke;ctx.lineWidth=o.width;ctx.stroke()}
  }
  queue.length=0;
 }
 function background(r,p,front){
  const horizon=cy+Math.tan(Math.asin(sp))*F;
  const sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,r.colors[0]);sky.addColorStop(clamp(horizon/H*.64,.22,.52),r.colors[1]);sky.addColorStop(clamp(horizon/H+.08,.45,.82),r.colors[2]);sky.addColorStop(1,r.colors[3]);
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  const sx=W*.77-Math.sin(camYaw)*W*.23, y=horizon-H*.13, rad=Math.min(W,H)*.061;
  if(r.id!==2){
   const sun=ctx.createRadialGradient(sx,y,0,sx,y,rad*2.9);
   sun.addColorStop(0,'#ffecbfe0');sun.addColorStop(.31,'#ffdbb1aa');sun.addColorStop(1,'#ffbd7800');
   ctx.fillStyle=sun;ctx.fillRect(sx-rad*3,y-rad*3,rad*6,rad*6);
  }
  ctx.fillStyle=r.id===2?'#f0d7b6':'#ffce94';ctx.beginPath();ctx.arc(sx,y,rad*(r.id===2?.62:1),0,TAU);ctx.fill();
  if(r.id===2){ctx.fillStyle=r.colors[1];ctx.beginPath();ctx.arc(sx+rad*.27,y-rad*.19,rad*.66,0,TAU);ctx.fill()}
  const cloud=seed(8318);
  for(let i=0;i<24;i++){
   const x=((cloud()*(W+210)-camYaw*(33+i*7)-clock*(.8+i%3)*1.6)%(W+210)+(W+210))%(W+210)-105;
   const y=cloud()*Math.max(H*.22,horizon*.6),w=22+cloud()*W*.2;
   ctx.fillStyle=i%2?'#f4af9b21':'#192e511c';
   ctx.beginPath();ctx.ellipse(x,y,w,2+cloud()*10,0,0,TAU);ctx.fill();
  }
  ctx.save();ctx.translate(cx,horizon);ctx.rotate(camRoll);ctx.translate(-cx,-horizon);
  const sea=ctx.createLinearGradient(0,horizon,0,Math.max(horizon+2,H*1.07));sea.addColorStop(0,mix(r.colors[2],r.colors[3],.66));sea.addColorStop(1,mix(r.colors[0],r.colors[3],.67));
  ctx.fillStyle=sea;ctx.fillRect(-W,horizon,W*3,H*2);
  // Two distant banks, backlit and separated by a sliver of open water.
  const ledges=seed(4026+r.id);
  for(let bank=0;bank<2;bank++){
   const shift=camYaw*(bank?60:34);
   ctx.beginPath();ctx.moveTo(-W,horizon+6);
   for(let j=-31;j<=61;j++){
    const x=(j/30)*W-shift;
    const shelf=(Math.sin(j*.29+bank*.8)+1)*.8+(Math.cos(j*.17+bank)+1)*.6;
    const step=(j%3===0?ledges()*1.3:ledges()*.6);
    ctx.lineTo(x,horizon-(shelf+step)**2*H*.0022*(bank?.58:1)+bank*4);
   }
   ctx.lineTo(2*W,horizon+7+bank);ctx.lineTo(-W,horizon+7+bank);ctx.closePath();
   ctx.fillStyle=bank?'#303b4f38':'#292e4b42';ctx.fill();
  }
  ctx.strokeStyle='#ffddba69';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-W,horizon);ctx.lineTo(W*2,horizon);ctx.stroke();ctx.restore();
  // World-space wake streaks reinforce movement and distance.
  for(let j=-4;j<=13;j++){
   const z=Math.floor(p.z/54)*54+j*54;
   for(let i=-9;i<=9;i++){
    const x=Math.floor(p.x/68)*68+i*68+18*Math.sin(z+i*951),n=11+31*Math.abs(Math.sin(z*i+1));
    const a=project(world(x,.7,z)),b=project(world(x+n,.7,z+5));if(!a||!b||a[2]>730)continue;
    ctx.strokeStyle=j%3===0?'#ffe9b637':'#a2c6cd2a';ctx.lineWidth=1;trace([a,b],false);ctx.stroke();
   }
  }
  if(front>0){
   const fragments=seed(3836);
   for(let i=0;i<8;i++){
    const t=fragments(),x=i%2?W-front*W*(t*.4):front*W*(t*.35);
    const y=H*(.22+fragments()*.67)+Math.sin(clock*(reduced?0:.32)+i)*H*.05;
    const d=W*(.1+fragments()*.26)*front,c=ctx.createRadialGradient(x,y,0,x,y,d);
    c.addColorStop(0,'rgba(215,195,206,'+(front*.16)+')');c.addColorStop(1,'#c7bac800');
    ctx.fillStyle=c;ctx.fillRect(x-d,y-d,d*2,d*2);
   }
   const veil=ctx.createLinearGradient(0,0,W,0);veil.addColorStop(0,'rgba(193,189,211,'+(front*.27)+')');veil.addColorStop(.5,'rgba(212,194,203,'+(front*.02)+')');veil.addColorStop(1,'rgba(193,189,211,'+(front*.27)+')');ctx.fillStyle=veil;ctx.fillRect(0,0,W,H)}
 }
 function box(x,y,z,w,h,d,palette){
  const q=(a,b,c)=>world(x+a*w,y+b*h,z+c*d);
  const a=q(-.5,0,-.5),b=q(.5,0,-.5),c=q(.5,0,.5),d1=q(-.5,0,.5);
  const e=q(-.5,1,-.5),f=q(.5,1,-.5),g=q(.5,1,.5),h1=q(-.5,1,.5);
  poly([a,b,f,e],palette[0]);poly([b,c,g,f],palette[1]);poly([c,d1,h1,g],palette[0]);poly([d1,a,e,h1],palette[1]);poly([e,f,g,h1],palette[2]);
 }
 function island(a,route,lit){
  const rnd=seed(a.flavor*4129+1773),pal=rock[a.flavor%rock.length],N=8;
  const tint=clamp((xyz(world(a.x,0,a.z)).z-200)/1600,0,.62), sh=pal.map(x=>mix(x,route.colors[1],tint));
  const top=[],cut=[],bottom=[];
  for(let j=0;j<N;j++){
   const turn=j/N*TAU+rnd()*.23,d=a.r*(.64+rnd()*.3),x=Math.cos(turn)*d,z=Math.sin(turn)*d;
   top.push(world(a.x+x,a.top, a.z+z));cut.push(world(a.x+x*1.16,a.top*.63,a.z+z*1.14));
   bottom.push(world(a.x+x*1.32,-1,a.z+z*1.2));
  }
  for(let j=0;j<N;j++){
   const k=(j+1)%N;poly([bottom[j],bottom[k],cut[k],cut[j]],sh[j%3===1?1:0]);
   poly([cut[j],cut[k],top[k],top[j]],sh[j%3===0?2:1]);
  }
  poly(top,sh[2]);
  if(a.named){
   const x=a.x,z=a.z,r=a.r,y=a.top+.06;
   poly([world(x-r*.48,y,z-r*.34),world(x+r*.16,y,z-r*.29),world(x+r*.42,y,z+r*.23),world(x-r*.12,y,z+r*.27)],mix(pal[3],route.colors[1],tint*.7+.29),null,1,-1.2);
  }
  if(!a.named){
   if(a.flavor%3===0){const y=a.top;for(let i=0;i<3;i++){const x=a.x+(rnd()-.5)*a.r*.7,z=a.z+(rnd()-.5)*a.r*.7;poly([world(x-3,y,z),world(x+3,y,z),world(x+1,y+7+rnd()*8,z)],sh[3]);}}
   return;
  }
  const i=a.flavor,light=village[i%village.length];
  box(a.x,a.top,a.z,11,13,9,['#eee4c6','#b69a82','#f3b77b']);
  const window=(x,y,z,w,h,d)=>{
   const color=lit?'#fff5b4':'#4a4650';
   const z1=z-d*.5-.04,z2=z+d*.5+.04,y1=y+h*.34,y2=y+h*.7;
   for(const zc of [z1,z2]){
    poly([world(x-w*.22,y1,zc),world(x+w*.16,y1,zc),world(x+w*.16,y2,zc),world(x-w*.22,y2,zc)],color,null,1,-.15);
   }
   for(const xc of [x-w*.5-.04,x+w*.5+.04]){
    poly([world(xc,y1,z-d*.18),world(xc,y1,z+d*.19),world(xc,y2,z+d*.19),world(xc,y2,z-d*.18)],color,null,1,-.15);
   }
  };
  const roof=(x,y,z,w,d)=>{
   const A=world(x-w,y,z-d),B=world(x+w,y,z-d),C=world(x+w,y,z+d),E=world(x-w,y,z+d),U=world(x,y+5,z-d),V=world(x,y+5,z+d);
   poly([A,B,U],light);poly([C,E,V],light);poly([A,E,V,U], '#a55750');poly([B,C,V,U],'#cb7669');
  };
  roof(a.x,a.top+13,a.z,6.2,5.3);window(a.x,a.top,a.z,11,13,9);
  for(let j=0;j<4;j++){
   const t=j/4*TAU+i*.3,x=a.x+Math.cos(t)*(15+rnd()*6),z=a.z+Math.sin(t)*(15+rnd()*6),w=4+rnd()*5,h=4+rnd()*8;
   box(x,a.top,z,w,h,w,['#c8af97','#a98979','#dbbd9e']);roof(x,a.top+h,z,w*.63,w*.63);window(x,a.top,z,w,h,w);
  }
  if(i===route.stops.length-1){
   box(a.x-9,a.top,a.z-9,6,25,6,['#f9d6a2','#cfb486','#ffe6a9']);
   box(a.x-9,a.top+25,a.z-9,8,4,8,lit?['#fcaa64','#ecd99a','#fff3bf']:['#6c5964','#796174','#91808b']);
  }
  if(i%2===0){const x=a.x+13,z=a.z-6;line(world(x,a.top,z),world(x,a.top+14,z),'#3d3f51',1);
   const rip=Math.sin(clock*3+i)*2;poly([world(x,a.top+14,z),world(x+9,a.top+12+rip,z),world(x,a.top+10,z)],'#ffda85')}
 }
 function ring(s,route,active,past){
  const radius=route.radius-(active?0:3),u=Math.cos(s.turn),v=-Math.sin(s.turn),rgb=active?'#ffcc7b':past?'#7fe4c49c':'#d0aaa275';
  const face=(a,b)=>world(s.x+u*a,s.y+b,s.z+v*a);
  const count=38,thick=active?1.08:.56;
  for(let i=0;i<count;i++){
   let t=i/count*TAU,t2=(i+1)/count*TAU;if(!active&&i%3===2)continue;
   const A=Math.cos(t),B=Math.sin(t),C=Math.cos(t2),D=Math.sin(t2);
   poly([face(A*radius,B*radius),face(C*radius,D*radius),face(C*(radius+thick),D*(radius+thick)),face(A*(radius+thick),B*(radius+thick))],active&&i%4===0?'#fff5cf':rgb);
  }
  if(!active)return;
  for(let j=0;j<3;j++){
   const t=clock*(reduced?0:.9)+j*TAU/3,r=radius+3.1;
   const x=Math.cos(t)*r,y=Math.sin(t)*r,d=1.2;
   poly([face(x,y+d),face(x-d,y),face(x,y-d),face(x+d,y)],'#fff3c8');
  }
  const base=face(0,-radius-1),bottom=face(0,-radius-7);
  line(base,bottom,'#ffd48a',1.8);
 }
 function ribbon(d){
  for(let i=0;i<3;i++){
   const a=world(d.x+Math.sin(clock*1.8+i*2)*9,d.y-13+i*11,d.z-13),b=world(d.x+Math.sin(clock*1.8+i*2+1.4)*9,d.y-7+i*11,d.z+15);
   line(a,b,'#89e7d270',2);
  }
 }
 function spark(c){
  const q=1.8,w=Math.cos(clock*3)*q;
  poly([world(c.x,c.y+3,c.z),world(c.x+w,c.y,c.z+q),world(c.x,c.y-3,c.z),world(c.x-w,c.y,c.z-q)],'#fff0ae');
 }
 function glider(p){
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw),b=Math.sin(-p.bank),k=Math.cos(p.bank);
  const q=(x,y,z)=>world(p.x+((x*k-y*b)*cos+z*sin)*.68,p.y+(x*b+y*k)*.68,p.z+(-(x*k-y*b)*sin+z*cos)*.68);
  poly([q(0,-1,7),q(-11,1,-3),q(0,4,-2)],'#f5c381','#694754',1,-5);
  poly([q(0,4,-2),q(11,1,-3),q(0,-1,7)],'#db795f','#694754',1,-5);
  poly([q(-11,1,-3),q(-3,1,-4),q(0,4,-2)],'#ffdfab',null,1,-6);
  poly([q(0,4,-2),q(11,1,-3),q(3,1,-4)],'#ed9c70',null,1,-6);
  poly([q(0,-1,5),q(1.05,-2,-4),q(0,-4,-7),q(-1.05,-2,-4)],'#192a41','#ffdfb6',.7,-8);
  line(q(0,4,-2),q(0,-4,-7),'#fff2c4',1.3);
  if(p.v>47&&!reduced){for(let i=1;i<=5;i++){const offset=Math.sin(clock*9-i)*.6;line(q(-9+offset,.9,-i*6-4),q(-9+offset,.9,-i*6-9),'#ffdfb04a',1.2);line(q(9+offset,.9,-i*6-4),q(9+offset,.9,-i*6-9),'#ffdfb04a',1.2);}}
 }
 function label(s,r){
  const p=project(world(s.x,s.y+r.radius+7,s.z));
  if(!p||p[0]<16||p[0]>W-16||p[1]<102||p[1]>H-55)return;
  const size=clamp(F/p[2]*6+10,10,16);
  ctx.font='800 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  const text=s.name.toUpperCase(),ww=ctx.measureText(text).width+14,x=clamp(p[0],ww/2+6,W-ww/2-6);
  ctx.fillStyle='#102033df';ctx.fillRect(x-ww/2,p[1]-10,ww,20);ctx.fillStyle='#ffe2a4';ctx.fillText(text,x,p[1]);
 }
 function frame(f,mode,dt){
  clock+=(mode==='paused'||reduced?0:dt);
  const r=f.route,p=f.p, menu=mode==='menu';
  const v=menu?{...p,x:-82,z:-28,y:78,yaw:.22+Math.sin(clock*.16)*.05,bank:-.12,v:40}:p;
  if(lastMode!==mode&&mode!=='paused'){lastX=v.x;lastY=v.y;lastZ=v.z;lastYaw=v.yaw;}
  lastMode=mode;
  lastX=damp(lastX,v.x,7,dt);lastY=damp(lastY,v.y,5.2,dt);lastZ=damp(lastZ,v.z,7,dt);lastYaw=angle(lastYaw+angle(v.yaw-lastYaw)*(1-Math.exp(-7*dt)));
  camYaw=lastYaw;sy=Math.sin(camYaw);cyaw=Math.cos(camYaw);
  const pitch=menu?-.10:-.21;sp=Math.sin(pitch);cp=Math.cos(pitch);camRoll=reduced?0:camRoll+(v.bank*.12-camRoll)*(1-Math.exp(-6*dt));
  const trailing=menu?55:(W<540?38:34);
  eye=world(lastX-sy*trailing,lastY+(menu?12:12),lastZ-cyaw*trailing);
  background(r,v,clamp((18-f.remaining)/18,0,1));
  for (const a of f.world.islands){const z=xyz(world(a.x,a.top,a.z)).z;if(z>-a.r*2&&z<1600)island(a,r,a.named&&a.named.i<f.goal)}
  for(const s of r.stops){if(s.i>=f.goal-1&&s.i<=f.goal+2)ring(s,r,s.i===f.goal,s.i<f.goal)}
  for(const d of f.world.drafts){if(Math.abs(d.leg-f.goal)<=1)ribbon(d)}
  for(const c of f.world.coins){if(Math.abs(c.leg-f.goal)<=1&&!f.taken.has(c.id))spark(c)}
  glider(v);paint();
  if(!menu&&f.route.stops[f.goal])label(f.route.stops[f.goal],r);
  if(f.bump>1.9&&!reduced){ctx.fillStyle='rgba(255,154,112,'+((f.bump-1.9)*.35)+')';ctx.fillRect(0,0,W,H);}
 }
 return {frame};
}
