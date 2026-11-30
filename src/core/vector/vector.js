import {compileExpression} from '../expression/compile.js';
import {parse} from 'mathjs';
export const vectorSections={Forces:['combine','resolve','project'],Moments:['moment','couple','axis'],Equilibrium:['balance','reactions'],'Vector geometry':['between','direction','angle','dot','cross']};
export const vectorTools={combine:'Combine forces',resolve:'Resolve a force',project:'Project along a direction',moment:'Moment about a point',couple:'Couple moment',axis:'Moment about an axis',balance:'Check equilibrium',reactions:'Support reactions',between:'Vector between points',direction:'Magnitude & direction',angle:'Angle between vectors',dot:'Dot product',cross:'Cross product'};
export const defaults={dimension:2,angle:'deg',force:'kN',length:'m'};
export const factor=(kind,s)=>({force:s.force==='kN'?1000:1,length:s.length==='mm'?.001:1,angle:s.angle==='deg'?Math.PI/180:1,moment:(s.force==='kN'?1000:1)*(s.length==='mm'?.001:1),number:1}[kind]??1);
export const unit=(kind,s)=>({force:s.force,length:s.length,angle:s.angle==='deg'?'°':'rad',moment:s.force+'·'+s.length,number:''}[kind]??'');
const scalar=(v,e=String(v))=>({v,e});
const binary=(a,b,op)=>scalar(op==='+'?a.v+b.v:op==='-'?a.v-b.v:op==='*'?a.v*b.v:a.v/b.v,a.e!==null&&b.e!==null?`(${a.e})${op}(${b.e})`:null);
const add=(a,b)=>binary(a,b,'+'),sub=(a,b)=>binary(a,b,'-'),mul=(a,b)=>binary(a,b,'*'),div=(a,b)=>binary(a,b,'/');
const sum=items=>items.reduce(add,scalar(0)),vadd=(a,b)=>a.map((x,i)=>add(x,b[i])),vsub=(a,b)=>a.map((x,i)=>sub(x,b[i])),scale=(a,b)=>a.map(x=>mul(x,b)),dot=(a,b)=>sum(a.map((x,i)=>mul(x,b[i])));
const fn=(name,a)=>scalar(Math[name](a.v),a.e!==null?`${name}(${a.e})`:null),norm=a=>fn('sqrt',dot(a,a));
const cross=(a,b)=>[sub(mul(a[1],b[2]),mul(a[2],b[1])),sub(mul(a[2],b[0]),mul(a[0],b[2])),sub(mul(a[0],b[1]),mul(a[1],b[0]))];
const zero=()=>[scalar(0),scalar(0),scalar(0)],nums=a=>a.map(x=>x.v),nz=(v,key)=>{if(norm(v).v===0)throw Object.assign(Error('Choose a nonzero direction vector.'),{field:key});return v;};
export function readEngineering(source,angle='deg'){
 if(!String(source).trim())throw Error('Enter a value.');
 let f;try{f=compileExpression(String(source),angle);}catch(e){throw Error(e.message);}
 if(f.symbols.size)throw Error('Use a numerical expression without x, y or z.');
 const value=f.eval();if(!Number.isFinite(value))throw Error('This expression has no finite real value.');
 if(Math.abs(value)>1e12)throw Error('Use a value with magnitude at most 10¹².');return value;
}
// Rewrite trig semantics before changing the displayed angle mode. No rounded value is substituted.
export function convertEngineering(source,kind,from,to){
 if(!String(source).trim())return source;
 readEngineering(source,from.angle);
 let expression=compileExpression(String(source),from.angle).source;
 if(from.angle!==to.angle){
  function visit(n){if(n.isFunctionNode){const name=n.fn.name,args=n.args.map(visit);if(['sin','cos','tan'].includes(name))args[0]=`(${args[0]})*${from.angle==='deg'?'pi/180':'180/pi'}`;let e=name+'('+args.join(',')+')';if(['asin','acos','atan'].includes(name))e=`(${e})*${from.angle==='deg'?'180/pi':'pi/180'}`;return e;}if(n.isParenthesisNode)return '('+visit(n.content)+')';if(n.isOperatorNode)return '('+(n.args.length===1?n.op+visit(n.args[0]):n.args.map(visit).join(n.op))+')';return n.toString();}
  expression=visit(parse(expression));
 }
 const ratio=factor(kind,from)/factor(kind,to);
 if(ratio!==1){const r=kind==='angle'?(from.angle==='deg'?'pi/180':'180/pi'):String(Number(ratio.toPrecision(12)));expression=`(${expression})*(${r})`;}
 return expression;
}
export function createVectorState(tool){
 const s={fields:{},forceModes:['cartesian','cartesian'],forceCount:tool==='combine'||tool==='balance'||tool==='reactions'?2:1,coupleCount:tool==='balance'||tool==='reactions'?1:0,support:'pin'};
 const set=(key,text,kind)=>s.fields[key]={text:String(text),kind,settings:{...defaults}};
 for(let i=0;i<2;i++){for(const [a,v] of Object.entries({x:i===0?3:0,y:i===0?4:-4,z:0}))set(`f${i}${a}`,v,'force');set(`f${i}mag`,5,'force');set(`f${i}az`,30,'angle');set(`f${i}el`,30,'angle');for(const a of ['x','y','z'])set(`p${i}${a}`,a==='x'?i*2:0,'length');}
 for(const prefix of ['o','p','q','a','b'])for(const a of ['x','y','z'])set(prefix+a,0,'length');
 set('px',2,'length');set('bx',4,'length');set('by',3,'length');set('qx',0,'length');set('qy',2,'length');
 for(const prefix of ['u','v','d'])for(const a of ['x','y','z'])set(prefix+a,a==='x'?1:a==='y'&&prefix==='v'?1:0,'number');
 set('ux',3,'number');set('uy',4,'number');
 for(const a of ['x','y','z'])set('c0'+a,0,'moment');set('tolF','.000001','force');set('tolM','.000001','moment');
 if(tool==='moment'||tool==='axis'||tool==='couple'){set('f0x',0,'force');set('f0y',5,'force');}
 if(tool==='axis'){set('dx',0,'number');set('dz',1,'number');}
 if(tool==='balance'){set('f0x',0,'force');set('f0y',5,'force');set('f1y',-5,'force');}
 if(tool==='reactions'){s.forceCount=1;set('f0x',0,'force');set('f0y',-10,'force');set('p0x',2,'length');set('by',0,'length');}
 return s;
}
export function vectorSchema(tool,s,settings){
 const dim=settings.dimension,axes=dim===3?['x','y','z']:['x','y'],groups=[];
 const field=(key,label,kind)=>({key,label,kind});
 const vec=(prefix,title,kind,as=axes)=>{const group={title,fields:as.map(a=>field(prefix+a,a+' component',kind))};groups.push(group);return group;};
 const point=(prefix,title)=>{const group=vec(prefix,title,'length');group.fields.forEach((f,i)=>f.label=axes[i]+' coordinate');};
 const forces=['combine','resolve','project','moment','couple','axis','balance','reactions'].includes(tool);
 if(forces)for(let i=0;i<(tool==='combine'||tool==='balance'||tool==='reactions'?s.forceCount:1);i++){
  const mode=s.forceModes[i]??'cartesian',group=mode==='cartesian'?vec('f'+i,'Force '+(i+1),'force'):{title:'Force '+(i+1),fields:[field('f'+i+'mag','Magnitude','force'),field('f'+i+'az',dim===3?'Azimuth':'Direction','angle'),...(dim===3?[field('f'+i+'el','Elevation','angle')]:[])]};if(mode!=='cartesian')groups.push(group);group.forceIndex=i;
  if(tool==='balance'||tool==='reactions')point('p'+i,'Application point '+(i+1));
 }
 if(['moment','axis'].includes(tool)){point('p','Application point P');point('o',tool==='axis'?'Point O on axis':'Reference point O');}
 if(tool==='couple'){point('p','Point P · force F');point('q','Point Q · opposite force −F');}
 if(['project','axis'].includes(tool))vec('d',tool==='axis'?'Axis direction d':'Projection direction d','number',tool==='axis'?['x','y','z']:axes);
 if(tool==='balance')point('o','Reference point O');
 if(tool==='balance'||tool==='reactions'){
  for(let i=0;i<s.coupleCount;i++)vec('c'+i,'Applied couple '+(i+1),'moment',dim===3?axes:['z']);
  if(tool==='reactions'){point('a',s.support==='pin'?'Pin A':'Fixed support A');if(s.support==='pin')point('b','Vertical roller B');}
  groups.push({title:'Check tolerance',advanced:true,fields:[field('tolF','Force residual tolerance','force'),field('tolM','Moment residual tolerance','moment')]});
 }
 if(tool==='between'){point('a','Point A');point('b','Point B');}
 if(['direction','angle','dot','cross'].includes(tool))vec('u','Vector u','number');
 if(['angle','dot','cross'].includes(tool))vec('v','Vector v','number');
 return groups;
}
export function calculateEngineering(tool,s,settings){
 const dim=settings.dimension,fields=vectorSchema(tool,s,settings).flatMap(g=>g.fields),values={},steps=[],outputs=[],diagram={arrows:[],points:[],lines:[],moments:[],angle:null};
 for(const f of fields){const record=s.fields[f.key]??{text:'0',kind:f.kind,settings:{...settings}};try{if(record.error)throw Error(record.error);const raw=readEngineering(record.text,record.settings.angle),base=convertEngineering(record.text,f.kind,record.settings,{angle:'rad',force:'N',length:'m'});values[f.key]=scalar(raw*factor(f.kind,record.settings),base);}catch(e){throw Object.assign(Error(e.message),{field:f.key});}}
 const get=k=>values[k]??scalar(0),vec=p=>['x','y','z'].map(a=>dim===2&&a==='z'?scalar(0):get(p+a)),point=p=>vec(p),out=(label,value,kind='number')=>outputs.push({label,values:Array.isArray(value)?value:[value],kind}),arrow=(from,vector,label,style='force')=>diagram.arrows.push({from:nums(from),vector:nums(vector),label,style}),pt=(p,label)=>diagram.points.push({p:nums(p),label}),line=(a,b)=>diagram.lines.push([nums(a),nums(b)]),moment=(p,m,label)=>diagram.moments.push({p:nums(p),vector:nums(m),label});
 const force=i=>{if((s.forceModes[i]??'cartesian')==='cartesian')return vec('f'+i);const m=get('f'+i+'mag'),az=get('f'+i+'az'),el=dim===3?get('f'+i+'el'):scalar(0);if(m.v<0)throw Object.assign(Error('Magnitude must be zero or positive; use direction for its sign.'),{field:'f'+i+'mag'});if(Math.abs(el.v)>Math.PI/2+1e-12)throw Object.assign(Error('Elevation must be between −90° and 90° (−π/2 and π/2 rad).'),{field:'f'+i+'el'});return [mul(m,mul(fn('cos',el),fn('cos',az))),mul(m,mul(fn('cos',el),fn('sin',az))),mul(m,fn('sin',el))];};
 const direction=(v,kind='number')=>{const mag=norm(v);out('Magnitude',mag,kind);if(mag.v===0){steps.push('A zero vector has no defined direction.');return 'Direction undefined for a zero vector.';}out('Unit direction',scale(v,div(scalar(1),mag)));if(dim===2)out('Direction from +x',scalar(Math.atan2(v[1].v,v[0].v),null),'angle');else out('Angles with +x, +y, +z',v.map(x=>scalar(Math.acos(Math.max(-1,Math.min(1,x.v/mag.v))),null)),'angle');return '';};
 let headline=vectorTools[tool],note='';
 if(tool==='combine'||tool==='resolve'||tool==='project'){
  const fs=Array.from({length:tool==='combine'?s.forceCount:1},(_,i)=>force(i));fs.forEach((f,i)=>arrow(zero(),f,'F'+(i+1)));const r=fs.reduce(vadd,zero());
  if(tool==='project'){const d=nz(vec('d'),'dx'),hat=scale(d,div(scalar(1),norm(d))),signed=dot(r,hat),p=scale(hat,signed);out('Signed component along d',signed,'force');out('Projected force',p,'force');arrow(zero(),p,'Projection','result');diagram.direction=nums(hat);steps.push('û = d / |d|','Signed component = F · û','Projected vector = (F · û) û');}
  else{out(tool==='combine'?'Resultant R':'Force components',r,'force');note=direction(r,'force');if(tool==='combine')arrow(zero(),r,'R','result');steps.push('Resolve each force: Fx = F cos(elevation) cos(azimuth), Fy = F cos(elevation) sin(azimuth), Fz = F sin(elevation). In 2D, elevation = 0.','R = ΣF; add matching Cartesian components.','|R| = √(Rx² + Ry² + Rz²)');}diagram.components=nums(r);
 }else if(['moment','couple','axis'].includes(tool)){
  const f=force(0),p=point('p'),o=point(tool==='couple'?'q':'o'),r=vsub(p,o),m=cross(r,f);pt(p,'P');pt(o,tool==='couple'?'Q':'O');arrow(p,f,'F');line(o,p);diagram.leverArm=true;
  if(tool==='couple'){arrow(o,scale(f,scalar(-1)),'−F');steps.push('The two forces are equal and opposite: ΣF = 0.','M = (P − Q) × F. A couple is independent of the reference point.');}
  else steps.push('r = P − O','M about O = r × F');
  if(tool==='axis'){const d=nz(['x','y','z'].map(a=>get('d'+a)),'dx'),hat=scale(d,div(scalar(1),norm(d))),signed=dot(m,hat);out('Signed moment about axis',signed,'moment');out(dim===2?'Moment about O · z':'Moment vector about O',dim===2?m[2]:m,'moment');diagram.direction=nums(hat);diagram.axisOrigin=nums(o);moment(o,scale(hat,signed),'Axis moment');steps.push('Axis unit direction û = d / |d|','Moment about axis = û · (r × F)');}
  else{out(tool==='couple'?'Couple moment':'Moment about O',dim===2?m[2]:m,'moment');moment(o,m,'M');}if(tool==='couple')out('Net force',zero(),'force');out('Lever arm r',r,'length');
 }else if(tool==='balance'||tool==='reactions'){
  if(tool==='reactions'&&dim!==2)throw Object.assign(Error('Support reactions support 2D only. Choose 2D in Settings.'),{field:'support'});
  if(!['pin','fixed'].includes(s.support))throw Object.assign(Error('Choose a supported support configuration.'),{field:'support'});
  const o=point(tool==='balance'?'o':'a');pt(o,tool==='balance'?'O':'A');let r=zero(),m=zero();
  for(let i=0;i<s.forceCount;i++){const f=force(i),p=point('p'+i);r=vadd(r,f);m=vadd(m,cross(vsub(p,o),f));arrow(p,f,'F'+(i+1));pt(p,'P'+(i+1));}
  for(let i=0;i<s.coupleCount;i++){const c=dim===2?[scalar(0),scalar(0),get('c'+i+'z')]:vec('c'+i);m=vadd(m,c);moment(o,c,'C'+(i+1));}
  steps.push('ΣF = sum of all applied force vectors.','ΣM = Σ[(P − O) × F] + sum of applied couple moments.');
  if(tool==='reactions'){
   if(s.support==='pin'){const b=point('b'),span=sub(b[0],o[0]);if(Math.abs(span.v)<1e-10)throw Object.assign(Error('A and B need different x coordinates; a vertical roller cannot resist a moment with zero horizontal span.'),{field:'bx'});const by=div(mul(scalar(-1),m[2]),span),rb=[scalar(0),by,scalar(0)],ra=scale(vadd(r,rb),scalar(-1));out('Pin reaction A',ra,'force');out('Roller reaction By',by,'force');arrow(o,ra,'RA','result');arrow(b,rb,'RB','result');pt(b,'B');line(o,b);r=vadd(r,vadd(ra,rb));m=vadd(m,cross(vsub(b,o),rb));steps.push('By = −ΣM about A / (Bx − Ax)','Ax = −ΣFx; Ay = −ΣFy − By');note='2D rigid body: pin A supplies Ax and Ay; roller B supplies a signed vertical By. Negative By requires a support that can resist uplift. No member stresses or deflections.';}
   else{const ra=scale(r,scalar(-1)),ma=scale(m,scalar(-1));out('Support force A',ra,'force');out('Support moment Az',ma[2],'moment');arrow(o,ra,'RA','result');moment(o,ma,'MA');r=vadd(r,ra);m=vadd(m,ma);steps.push('A = −ΣF; MA = −ΣM about A');note='2D rigid body with one fixed support: Ax, Ay and Az moment. No member stresses or deflections.';}
  }
  const ft=get('tolF'),mt=get('tolM');if(ft.v<=0)throw Object.assign(Error('Force tolerance must be positive.'),{field:'tolF'});if(mt.v<=0)throw Object.assign(Error('Moment tolerance must be positive.'),{field:'tolM'});
  const ok=norm(r).v<=ft.v&&norm(m).v<=mt.v;headline=ok?'Balanced within tolerance':'Not in equilibrium';out('Force residual ΣF',r,'force');out('Moment residual ΣM',dim===2?m[2]:m,'moment');out('|ΣF|',norm(r),'force');out('|ΣM|',norm(m),'moment');out('Force tolerance',ft,'force');out('Moment tolerance',mt,'moment');arrow(o,r,'ΣF','residual');moment(o,m,'ΣM');steps.push('Both checks must pass: |ΣF| ≤ force tolerance AND |ΣM| ≤ moment tolerance.');
 }else{
  let u=vec('u'),v=vec('v');
  if(tool==='between'){const a=point('a'),b=point('b');u=vsub(b,a);pt(a,'A');pt(b,'B');arrow(a,u,'AB','geometry');out('AB = B − A',u,'length');note=direction(u,'length');steps.push('Subtract coordinates: AB = (Bx − Ax, By − Ay, Bz − Az).');}
  else {arrow(zero(),u,'u','geometry');if(tool!=='direction')arrow(zero(),v,'v','geometry');
   if(tool==='direction'){note=direction(u);out('Vector u',u);steps.push('|u| = √(ux² + uy² + uz²)','Unit direction = u / |u|');}
   if(tool==='dot'){out('u · v',dot(u,v));steps.push('u · v = ux vx + uy vy + uz vz');}
   if(tool==='cross'){const c=cross(u,v);out(dim===2?'Signed z component of u × v':'u × v',dim===2?c[2]:c);moment(zero(),c,'u × v');steps.push('u × v = (uy vz − uz vy, uz vx − ux vz, ux vy − uy vx).','In 2D, z is the out-of-plane component; +z points toward you.');}
   if(tool==='angle'){nz(u,'ux');nz(v,'vx');const cosine=div(dot(u,v),mul(norm(u),norm(v))),a=scalar(Math.acos(Math.max(-1,Math.min(1,cosine.v))),cosine.e!==null?'acos('+cosine.e+')':null);out('Angle between u and v',a,'angle');diagram.angle=a.v;steps.push('θ = acos[(u · v) / (|u| |v|)], in [0, π].');}
  }
 }
 for(const o of outputs)if(o.values.some(x=>!Number.isFinite(x.v)))throw Error('The calculation exceeds finite numerical range. Use smaller inputs.');
 return {headline,note,outputs,steps,diagram};
}
