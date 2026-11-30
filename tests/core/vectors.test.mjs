import assert from 'node:assert/strict';
import {createVectorState,calculateEngineering,defaults,readEngineering,convertEngineering,factor,vectorTools} from '../../src/core/vector/vector.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
const run=(t,s,settings=defaults)=>calculateEngineering(t,s,settings);
const output=(r,label)=>r.outputs.find(o=>o.label===label).values.map(x=>x.v);
const set=(s,key,text,kind,settings=defaults)=>s.fields[key]={text:String(text),kind,settings:{...settings}};
for(const tool of Object.keys(vectorTools))assert.ok(run(tool,createVectorState(tool)).outputs.length);
let s=createVectorState('resolve');s.forceModes[0]='polar';set(s,'f0mag','2','force');set(s,'f0az','30','angle');
let r=run('resolve',s);close(output(r,'Force components')[0],1000*Math.sqrt(3));close(output(r,'Force components')[1],1000);
set(s,'f0el','30','angle');r=run('resolve',s,{...defaults,dimension:3});close(output(r,'Force components')[0],1500);close(output(r,'Force components')[2],1000);
s=createVectorState('combine');s.forceCount=3;s.forceModes.push('cartesian');set(s,'f2x','-3','force');r=run('combine',s);close(output(r,'Magnitude')[0],0);assert.match(r.note,/undefined/);
s=createVectorState('moment');r=run('moment',s);close(output(r,'Moment about O')[0],10000);set(s,'ox','1','length');close(output(run('moment',s),'Moment about O')[0],5000);
s=createVectorState('couple');r=run('couple',s);close(output(r,'Couple moment')[0],10000);assert.deepEqual(output(r,'Net force'),[0,0,0]);
s=createVectorState('axis');r=run('axis',s);close(output(r,'Signed moment about axis')[0],10000);set(s,'dz','-1','number');close(output(run('axis',s),'Signed moment about axis')[0],-10000);
s=createVectorState('balance');r=run('balance',s);assert.equal(r.headline,'Not in equilibrium');assert.deepEqual(output(r,'Force residual ΣF'),[0,0,0]);close(output(r,'Moment residual ΣM')[0],-10000);
set(s,'c0z','10','moment');assert.equal(run('balance',s).headline,'Balanced within tolerance');set(s,'c0z','10.001','moment');assert.equal(run('balance',s).headline,'Not in equilibrium');
s=createVectorState('reactions');r=run('reactions',s);close(output(r,'Pin reaction A')[1],5000);close(output(r,'Roller reaction By')[0],5000);assert.equal(r.headline,'Balanced within tolerance');
s.support='fixed';r=run('reactions',s);close(output(r,'Support force A')[1],10000);close(output(r,'Support moment Az')[0],20000);s.support='pin';set(s,'bx','0','length');assert.throws(()=>run('reactions',s),/different x/);assert.throws(()=>run('reactions',s,{...defaults,dimension:3}),/2D only/);
s=createVectorState('between');close(output(run('between',s),'Magnitude')[0],5);set(s,'bz','12','length');close(output(run('between',s,{...defaults,dimension:3}),'Magnitude')[0],13);
s=createVectorState('cross');set(s,'ux',1,'number');set(s,'uy',0,'number');set(s,'vx',0,'number');set(s,'vy',1,'number');assert.deepEqual(output(run('cross',s,{...defaults,dimension:3}),'u × v'),[0,0,1]);close(output(run('angle',s),'Angle between u and v')[0],Math.PI/2);close(output(run('dot',s),'u · v')[0],0);
set(s,'ux',0,'number');assert.throws(()=>run('angle',s),/nonzero/);
for(const [expr,expected]of [['-3/4',-.75],['sqrt(2)^2',2],['sin(30)',.5],['cos(pi/3)',.5]])close(readEngineering(expr,expr.includes('pi')?'rad':'deg'),expected);
for(const expr of ['', '1/0','sqrt(-1)','x+1','a=3','import("x")'])assert.throws(()=>readEngineering(expr));
for(const kind of ['force','length','moment','angle','number'])for(const expr of ['3/4','sin(30)+2','asin(1/2)','sqrt(2)']){
 const from=defaults,to={...defaults,angle:'rad',force:'N',length:'mm'},converted=convertEngineering(expr,kind,from,to);
 close(readEngineering(expr,from.angle)*factor(kind,from),readEngineering(converted,to.angle)*factor(kind,to));
 const back=convertEngineering(converted,kind,to,from);close(readEngineering(back,from.angle),readEngineering(expr,from.angle));
}
s=createVectorState('moment');const before=run('moment',s);const changed={...defaults,force:'N',length:'mm',angle:'rad'};const after=run('moment',s,changed);close(output(before,'Moment about O')[0],output(after,'Moment about O')[0]);
set(s,'f0y','', 'force');try{run('moment',s);assert.fail();}catch(e){assert.equal(e.field,'f0y');}
console.log('PASS: 13 tools, 2D/3D, pure couple, force and moment equilibrium, reactions, unit and angle-expression conversions, zero vectors and invalid input.');
