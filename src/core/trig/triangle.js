const RAD=Math.PI/180;
export const trigCases={
 Ac:{label:'Angle A + hypotenuse c',type:'right',fields:['A','c'],defaults:{A:30,c:10}},
 Ab:{label:'Angle A + adjacent side b',type:'right',fields:['A','b'],defaults:{A:35,b:8}},
 Aa:{label:'Angle A + opposite side a',type:'right',fields:['A','a'],defaults:{A:40,a:6}},
 ab:{label:'Opposite a + adjacent b',type:'right',fields:['a','b'],defaults:{a:3,b:4}},
 ac:{label:'Opposite a + hypotenuse c',type:'right',fields:['a','c'],defaults:{a:3,c:5}},
 bc:{label:'Adjacent b + hypotenuse c',type:'right',fields:['b','c'],defaults:{b:4,c:5}},
 sas:{label:'Two sides + included angle (SAS)',type:'general',fields:['b','c','A'],defaults:{b:7,c:10,A:50}},
 aas:{label:'Two angles + side a (ASA / AAS)',type:'general',fields:['A','B','a'],defaults:{A:45,B:65,a:8}},
 sss:{label:'Three sides (SSS)',type:'general',fields:['a','b','c'],defaults:{a:5,b:6,c:7}},
 ssa:{label:'Two sides + opposite angle (SSA)',type:'general',fields:['a','b','A'],defaults:{a:7,b:10,A:30}}
};
export const trigNumber=x=>Number(x.toPrecision(9)).toString();
export function readTrigValue(value){
 const text=String(value).trim().replace('−','-').replace(',','.');
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:\s*\/\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)?$/i.test(text))throw Error('Enter a number, decimal or fraction in every known-value field.');
 const parts=text.split('/').map(Number),n=parts.length===2?parts[0]/parts[1]:parts[0];
 if(!Number.isFinite(n)||n<=0||n>1e9)throw Error('Lengths must be positive and at most 1 billion; angles must be positive.');return n;
}
function anglesFromSides(a,b,c){
 const scale=Math.max(a,b,c),x=a/scale,y=b/scale,z=c/scale;
 if(x+y<=z||x+z<=y||y+z<=x)throw Error('These lengths cannot form a triangle. Any two sides must add to more than the third.');
 const area4=Math.sqrt((x+y+z)*(-x+y+z)*(x-y+z)*(x+y-z));
 return {A:Math.atan2(area4,y*y+z*z-x*x)/RAD,B:Math.atan2(area4,x*x+z*z-y*y)/RAD,C:Math.atan2(area4,x*x+y*y-z*z)/RAD};
}
function checked(t,steps,expressions={}){
 if(['a','b','c','A','B','C'].some(k=>!Number.isFinite(t[k])||t[k]<=0)||Math.min(t.A,t.B,t.C)<1e-7)throw Error('This triangle is too flat to calculate reliably. Choose less extreme values.');
 return {triangle:t,steps,expressions};
}
function solveTriangleDegrees(caseId,raw){
 const config=trigCases[caseId];if(!config)throw Error('Choose a triangle case.');
 const t={},steps=[],expressions={},add=(title,latex,note='')=>steps.push({title,latex,note}),n=trigNumber,e=k=>'('+String(raw[k]).trim().replace('−','-').replace(',','.')+')';
 for(const k of config.fields){t[k]=readTrigValue(raw[k]);if(k===k.toUpperCase()&&t[k]>=(config.type==='right'?90:180))throw Error(config.type==='right'?'Angle A must be between 0° and 90°.':'Each angle must be between 0° and 180°.');}
 if(config.type==='right'){
  t.C=90;
  if('A' in t){
   const angle=t.A,known=config.fields[1],v=t[known];t.B=90-angle;
   if(known==='c'){
    t.a=v*Math.sin(angle*RAD);t.b=v*Math.cos(angle*RAD);
    add('Use sine for the opposite side',`\\sin A=\\frac{a}{c},\\quad a=${n(v)}\\sin(${n(angle)}^\\circ)\\approx ${n(t.a)}`);
    add('Use cosine for the adjacent side',`\\cos A=\\frac{b}{c},\\quad b=${n(v)}\\cos(${n(angle)}^\\circ)\\approx ${n(t.b)}`);
    expressions.a=`${e('c')}*sin(${e('A')})`;expressions.b=`${e('c')}*cos(${e('A')})`;
   }else if(known==='b'){
    t.a=v*Math.tan(angle*RAD);t.c=v/Math.cos(angle*RAD);
    add('Use tangent for the opposite side',`\\tan A=\\frac{a}{b},\\quad a=${n(v)}\\tan(${n(angle)}^\\circ)\\approx ${n(t.a)}`);
    add('Use cosine for the hypotenuse',`\\cos A=\\frac{b}{c},\\quad c=\\frac{${n(v)}}{\\cos(${n(angle)}^\\circ)}\\approx ${n(t.c)}`);
    expressions.a=`${e('b')}*tan(${e('A')})`;expressions.c=`${e('b')}/cos(${e('A')})`;
   }else{
    t.b=v/Math.tan(angle*RAD);t.c=v/Math.sin(angle*RAD);
    add('Use tangent for the adjacent side',`\\tan A=\\frac{a}{b},\\quad b=\\frac{${n(v)}}{\\tan(${n(angle)}^\\circ)}\\approx ${n(t.b)}`);
    add('Use sine for the hypotenuse',`\\sin A=\\frac{a}{c},\\quad c=\\frac{${n(v)}}{\\sin(${n(angle)}^\\circ)}\\approx ${n(t.c)}`);
    expressions.b=`${e('a')}/tan(${e('A')})`;expressions.c=`${e('a')}/sin(${e('A')})`;
   }
  }else{
   if(caseId==='ab'){
    t.c=Math.hypot(t.a,t.b);t.A=Math.atan2(t.a,t.b)/RAD;
    add('Find the hypotenuse',`c=\\sqrt{a^2+b^2}=\\sqrt{${n(t.a)}^2+${n(t.b)}^2}\\approx ${n(t.c)}`);
    add('Use inverse tangent',`A=\\arctan\\left(\\frac{a}{b}\\right)=\\arctan\\left(\\frac{${n(t.a)}}{${n(t.b)}}\\right)\\approx ${n(t.A)}^\\circ`);
    expressions.c=`sqrt(${e('a')}^2+${e('b')}^2)`;expressions.A=`atan(${e('a')}/${e('b')})`;
   }else{
    const k=caseId==='ac'?'a':'b',missing=k==='a'?'b':'a';if(t[k]>=t.c)throw Error('The hypotenuse c must be longer than either leg.');
    t[missing]=Math.sqrt((t.c-t[k])*(t.c+t[k]));t.A=Math.atan2(t.a,t.b)/RAD;
    add('Find the missing leg',`${missing}=\\sqrt{c^2-${k}^2}=\\sqrt{${n(t.c)}^2-${n(t[k])}^2}\\approx ${n(t[missing])}`);
    const fn=k==='a'?'arcsin':'arccos';
    add('Use '+(k==='a'?'inverse sine':'inverse cosine'),`A=\\${fn}\\left(\\frac{${k}}{c}\\right)=\\${fn}\\left(\\frac{${n(t[k])}}{${n(t.c)}}\\right)\\approx ${n(t.A)}^\\circ`);
    expressions[missing]=`sqrt(${e('c')}^2-${e(k)}^2)`;expressions.A=`${k==='a'?'asin':'acos'}(${e(k)}/${e('c')})`;
   }t.B=90-t.A;
  }
  expressions.B='90-('+(expressions.A??e('A'))+')';
  add('Complete the angles',`B=90^\\circ-A\\approx ${n(t.B)}^\\circ`);
  return [checked(t,steps,expressions)];
 }
 if(caseId==='aas'){
  t.C=180-t.A-t.B;if(t.C<=0)throw Error('The two known angles must add to less than 180°.');
  t.b=t.a*Math.sin(t.B*RAD)/Math.sin(t.A*RAD);t.c=t.a*Math.sin(t.C*RAD)/Math.sin(t.A*RAD);
  add('Find the third angle',`C=180^\\circ-${n(t.A)}^\\circ-${n(t.B)}^\\circ=${n(t.C)}^\\circ`);
  add('Apply the sine rule',`\\frac{a}{\\sin A}=\\frac{b}{\\sin B}=\\frac{c}{\\sin C}`);
  expressions.C=`180-${e('A')}-${e('B')}`;
  for(const k of ['b','c']){const angle=k.toUpperCase();add('Find side '+k,`${k}=\\frac{${n(t.a)}\\sin(${n(t[angle])}^\\circ)}{\\sin(${n(t.A)}^\\circ)}\\approx ${n(t[k])}`);expressions[k]=`${e('a')}*sin(${k==='b'?e('B'):expressions.C})/sin(${e('A')})`;}
 }else if(caseId==='ssa'){
  const s=t.b*Math.sin(t.A*RAD)/t.a;if(s>1+8*Number.EPSILON)throw Error('No triangle fits these values: the sine rule gives sin B greater than 1.');
  const first=Math.asin(Math.abs(1-s)<=8*Number.EPSILON?1:s)/RAD,choices=[first,180-first].filter((B,i,all)=>t.A+B<180-1e-7&&(!i||Math.abs(B-all[0])>1e-7));
  if(!choices.length)throw Error('No triangle fits these sides and angle.');
  return choices.map(B=>{const C=180-t.A-B,c=t.a*Math.sin(C*RAD)/Math.sin(t.A*RAD);return checked({...t,B,C,c},[
   {title:'Apply the sine rule',latex:`\\sin B=\\frac{b\\sin A}{a}=\\frac{${n(t.b)}\\sin(${n(t.A)}^\\circ)}{${n(t.a)}}\\approx ${n(s)}`},
   {title:'Check both possible angles',latex:`B_1=\\arcsin(${n(s)})\\approx ${n(first)}^\\circ,\\quad B_2=180^\\circ-B_1`,note:'Only candidates with A + B < 180° form a triangle. SSA may have zero, one or two solutions.'},
   {title:'Use this solution',latex:`B\\approx ${n(B)}^\\circ,\\quad C=180^\\circ-A-B\\approx ${n(C)}^\\circ`},
   {title:'Find the remaining side',latex:`c=\\frac{a\\sin C}{\\sin A}\\approx ${n(c)}`}
  ]);});
 }else{
  if(caseId==='sas'){
   t.a=Math.hypot(t.b-t.c,2*Math.sqrt(t.b)*Math.sqrt(t.c)*Math.sin(t.A*RAD/2));
   add('Apply the cosine rule',`a^2=b^2+c^2-2bc\\cos A`);
   add('Find the opposite side',`a=\\sqrt{${n(t.b)}^2+${n(t.c)}^2-2(${n(t.b)})(${n(t.c)})\\cos(${n(t.A)}^\\circ)}\\approx ${n(t.a)}`);
   expressions.a=`sqrt(${e('b')}^2+${e('c')}^2-2*${e('b')}*${e('c')}*cos(${e('A')}))`;
  }
  Object.assign(t,anglesFromSides(t.a,t.b,t.c));
  for(const k of (caseId==='sss'?['A','B','C']:['B','C'])){const side=k.toLowerCase(),others=['a','b','c'].filter(v=>v!==side),[u,v]=others;add('Find angle '+k,`${k}=\\arccos\\left(\\frac{${u}^2+${v}^2-${side}^2}{2${u}${v}}\\right)\\approx ${n(t[k])}^\\circ`);if(caseId==='sss')expressions[k]=`acos((${e(u)}^2+${e(v)}^2-${e(side)}^2)/(2*${e(u)}*${e(v)}))`;}
 }
 return [checked(t,steps,expressions)];
}


// Angle-unit support (audit B5). The solver works in degrees internally; in
// radian mode the angle inputs are converted on the way in and every angle in
// the result is converted back. Radian inputs may use π, e.g. "π/6" or "2π/3".
export const ANGLE_UNITS=['deg','rad'];
export function readRadianValue(value){
 const text=String(value).trim().replace('−','-').replace(',','.').replace(/\s+/g,'');
 const m=text.match(/^(\d+(?:\.\d*)?|\.\d+)?(π|pi)?(?:\/(\d+(?:\.\d*)?|\.\d+))?$/i);
 if(!m||(!m[1]&&!m[2]))throw Error('Enter an angle in radians, such as 0.5, π/6 or 2π/3.');
 const n=(m[1]?Number(m[1]):1)*(m[2]?Math.PI:1)/(m[3]?Number(m[3]):1);
 if(!Number.isFinite(n)||n<=0)throw Error('Angles must be positive.');
 return n;
}
export function solveTriangle(caseId,raw,{angleUnit='deg'}={}){
 if(!ANGLE_UNITS.includes(angleUnit))throw Error('Choose degrees or radians.');
 if(angleUnit==='deg')return solveTriangleDegrees(caseId,raw).map(r=>({...r,angleUnit}));
 const config=trigCases[caseId];if(!config)throw Error('Choose a triangle case.');
 const converted={...raw};
 for(const k of config.fields)if(k===k.toUpperCase())converted[k]=String(readRadianValue(raw[k])/RAD);
 return solveTriangleDegrees(caseId,converted).map(r=>{
  const triangle={...r.triangle};for(const k of ['A','B','C'])triangle[k]=triangle[k]*RAD;
  const steps=[{title:'Convert radians to degrees',latex:'\\theta^\\circ=\\theta\\cdot\\frac{180^\\circ}{\\pi}',note:'The steps below use degrees; the final angles are shown in radians.'},...r.steps];
  return {...r,triangle,steps,angleUnit};
 });
}
