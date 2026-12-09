import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routes,angle,fresh,tick,crossesGate} from '../flight.mjs';

const step=1/60;
function fly(f, input, seconds){for(let i=0;i<seconds/step;i++)tick(f,input,step)}
function steer(f,chaseSparks=false){
 const {p,route,world}=f;
 const a=world.coins[f.goal];
 const s=chaseSparks&&f.goal%2===0&&a&&!f.taken.has(a.id)?a:route.stops[f.goal]; if(!s)return {};
 const ahead=angle(Math.atan2(s.x-p.x,s.z-p.z)-p.yaw),alt=s.y-p.y-p.vy*.24;
 return {turn:Math.abs(ahead)>.017?Math.sign(ahead):0,pitch:Math.abs(ahead)>1.2?0:Math.abs(alt)>5?Math.sign(alt):0};
}

for (const r of routes)test('complete a clean run along '+r.name,()=>{
 const f=fresh(r);
 for(let i=0;i<7200&&!f.done;i++)tick(f,steer(f),step);
 assert.equal(f.done,'won');
 assert.equal(f.goal,r.stops.length);
 assert.ok(f.remaining>12);
 assert.ok(f.score>r.stops.length*500);
 assert.ok(f.elapsed>18);
});

for (const r of routes)test('reachable gold medal with optional sparks on '+r.name,()=>{
 const f=fresh(r);
 for(let i=0;i<7200&&!f.done;i++)tick(f,steer(f,true),step);
 assert.equal(f.done,'won');
 assert.ok(f.coins>=3);
 assert.ok(f.score>=r.medals[1]);
});

test('dive gains and climb trades speed for elevation',()=>{
 const r=routes[0],diving=fresh(r),climbing=fresh(r);
 fly(diving,{pitch:-1},1.5);fly(climbing,{pitch:1},1.5);
 assert.ok(diving.p.v>climbing.p.v+27);
 assert.ok(climbing.p.y>diving.p.y+45);
 assert.equal(diving.penalty,0);
});

test('a water scrape costs five seconds once and recovers above the surface',()=>{
 const f=fresh(routes[0]);f.p.y=13;
 tick(f,{},step);assert.equal(f.penalty,1);assert.deepEqual(f.events,[{kind:'bump'}]);
 assert.ok(f.p.y>=36);assert.ok(Math.abs(f.remaining-(routes[0].time-5-step))<.0001);
 fly(f,{pitch:-1},.4); assert.equal(f.penalty,1);
});

test('a swept ring crossing must intersect the visible disk, in either direction',()=>{
 const g={x:100,y:50,z:-100,turn:Math.PI/2};
 const left={x:61,y:60,z:-108},right={x:139,y:52,z:-114};
 assert.ok(crossesGate(left,right,g,21));
 assert.ok(crossesGate(right,left,g,21));
 assert.ok(crossesGate(left,{x:100,y:50,z:-100},g,21));
 assert.equal(crossesGate({x:100,y:50,z:-100},right,g,21),false);
 assert.equal(crossesGate({x:110,y:50,z:-100},{x:120,y:50,z:-100},g,21),false);
 assert.equal(crossesGate({x:99,y:50,z:-124},{x:102,y:50,z:-124},g,21),false);
 assert.equal(crossesGate({x:99,y:72,z:-100},{x:102,y:72,z:-100},g,21),false);
});

test('passing near the ring and flying away does not dispatch; turning back through does',()=>{
 const f=fresh(routes[0]),s=f.route.stops[0],x=Math.sin(s.turn),z=Math.cos(s.turn);
 Object.assign(f.p,{x:s.x+x*4,y:s.y,z:s.z+z*4,yaw:s.turn});
 fly(f,{},.06);
 assert.equal(f.goal,0);
 f.p.yaw=angle(s.turn+Math.PI);
 fly(f,{},.27);
 assert.equal(f.goal,1);
});

test('a skipped gate cannot settle a later delivery',()=>{
 const f=fresh(routes[0]),b=f.route.stops[1];
 Object.assign(f.p,{x:b.x,y:b.y,z:b.z});
 tick(f,{},step);assert.equal(f.goal,0);
});

test('wind sparks are optional and cannot be booked twice',()=>{
 const f=fresh(routes[0]);Object.assign(f.p,f.world.coins[0]);tick(f,{},step);
 assert.equal(f.coins,1);assert.ok(f.remaining>f.route.time);
 fly(f,{},.15);assert.equal(f.coins,1);
});

test('expiration settles once and a replay starts clean',()=>{
 const f=fresh(routes[0]);f.remaining=.1;fly(f,{},1);
 assert.equal(f.done,'lost');assert.equal(f.remaining,0);assert.equal(f.events.filter(e=>e.kind==='lost').length,1);
 const replay=fresh(f.route);assert.equal(replay.done,null);assert.equal(replay.goal,0);assert.equal(replay.score,0);
});

test('same controls produce the same state and event history',()=>{
 const a=fresh(routes[2]),b=fresh(routes[2]);
 for(let i=0;i<1500&&!a.done;i++){const input=steer(a);tick(a,input,step);tick(b,input,step)}
 assert.deepEqual(a,b);
});
