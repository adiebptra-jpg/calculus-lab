import {parse} from 'mathjs';
import {compileExpression} from '../expression/compile.js';
import {symbolicDerivative} from '../calculus/symbolic.js';
import {polynomialCoefficients,polynomialRoots,polynomialValue as at,polynomialZero as zero} from './intersections.js';

const trim=p=>{while(p.length>1&&p.at(-1)===0)p.pop();return p;};
const diff=p=>p.length===1?[0]:p.slice(1).map((v,i)=>v*(i+1));
const add=(a,b,sign=1)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0)+sign*(b[i]||0)));
function multiply(a,b){if(a.length+b.length>18)throw Error('Polynomial degree is too high for this analysis.');const p=Array(a.length+b.length-1).fill(0);a.forEach((v,i)=>b.forEach((w,j)=>p[i+j]+=v*w));if(!p.every(Number.isFinite))throw Error();return trim(p);}
const power=(a,n)=>{let p=[1];for(let i=0;i<n;i++)p=multiply(p,a);return p;};
const unique=(xs,tol)=>xs.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>tol);
function range(lo,hi){if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo>=hi)throw Error('Enter finite bounds with From smaller than To.');if(hi-lo>1e6||Math.max(Math.abs(lo),Math.abs(hi))>1e9)throw Error('Use a range at most 1,000,000 wide, within ±1,000,000,000.');}

// Retain every original denominator so cancellation never erases a hole.
export function rational(source,angle){
 function visit(n){
  if(n.isParenthesisNode)return visit(n.content);
  let variable=false;n.traverse(v=>{if(v.isSymbolNode&&v.name==='x')variable=true;});
  if(!variable){const value=compileExpression(n.toString(),angle).eval();if(!Number.isFinite(value))throw Error();return {n:[value],d:[1],excluded:[]};}
  if(n.isSymbolNode&&n.name==='x')return {n:[0,1],d:[1],excluded:[]};
  if(!n.isOperatorNode)throw Error();
  const a=visit(n.args[0]);if(n.args.length===1)return {...a,n:n.op==='-'?a.n.map(v=>-v):a.n};
  if(n.op==='^'){
   const p=compileExpression(n.args[1].toString(),angle);if(p.symbols.has('x'))throw Error();const exponent=p.eval();
   if(!Number.isInteger(exponent)||Math.abs(exponent)>8)throw Error();
   return {n:power(exponent<0?a.d:a.n,Math.abs(exponent)),d:power(exponent<0?a.n:a.d,Math.abs(exponent)),excluded:[...a.excluded,...(exponent<0?[a.n]:[])]};
  }
  const b=visit(n.args[1]),excluded=[...a.excluded,...b.excluded];
  if(n.op==='+'||n.op==='-')return {n:add(multiply(a.n,b.d),multiply(b.n,a.d),n.op==='-'?-1:1),d:multiply(a.d,b.d),excluded};
  if(n.op==='*')return {n:multiply(a.n,b.n),d:multiply(a.d,b.d),excluded};
  if(n.op==='/')return {n:multiply(a.n,b.d),d:multiply(a.d,b.n),excluded:[...excluded,b.n]};
  throw Error();
 }
 try{const r=visit(parse(source));if(r.d.every(v=>v===0)||r.excluded.some(p=>p.every(v=>v===0)))return null;return r;}catch{return null;}
}
function order(p,x){let n=0;while(p.length>1&&zero(p,x)){p=diff(p);n++;}return {n,value:at(p,x),zero:p.every(v=>v===0)};}
function divide(n,d){const remainder=n.slice(),q=Array(Math.max(1,n.length-d.length+1)).fill(0);for(let k=n.length-d.length;k>=0;k--){const c=remainder[k+d.length-1]/d.at(-1);q[k]=c;for(let j=0;j<d.length;j++)remainder[k+j]-=c*d[j];remainder[k+d.length-1]=0;}return {q:trim(q),remainder:trim(remainder)};}
function rationalFeatures(r,lo,hi){
 const xs=unique([r.d,...r.excluded].flatMap(p=>polynomialRoots(p,lo,hi)),1e-9*Math.max(1,hi-lo)),vertical=[],holes=[];
 for(const x of xs){
  const numerator=order(r.n,x),denominator=order(r.d,x);
  if(!numerator.zero&&denominator.n>numerator.n){const sign=Math.sign(numerator.value/denominator.value),poleOrder=denominator.n-numerator.n;vertical.push({x,left:sign*(poleOrder%2?-1:1),right:sign});}
  else{
   // Equal orders cancel their identical factorial factors.
   const y=numerator.zero||numerator.n>denominator.n?0:numerator.value/denominator.value;
   if(Number.isFinite(y))holes.push({x,y});
  }
 }
 const {q,remainder}=divide(r.n,r.d),lines=[];
 if(remainder.some(v=>v!==0)&&q.length<=2)lines.push({slope:q[1]||0,intercept:q[0],kind:q.length===2?'slant':'horizontal'});
 return {vertical,holes,lines};
}
export function analyzeAsymptotes(source,{lo=-10,hi=10,angle='rad'}={}){
 range(lo,hi);compileExpression(source,angle);const r=rational(source,angle);
 if(!r)return {supported:false,lo,hi,vertical:[],holes:[],lines:[],note:'Asymptote analysis currently supports polynomials and ratios of polynomials. Trigonometric, exponential and logarithmic expressions need a separate limit analysis.'};
 return {supported:true,lo,hi,...rationalFeatures(r,lo,hi)};
}

function refine(f,lo,hi,maximize){const ratio=(Math.sqrt(5)-1)/2,score=x=>(maximize?-1:1)*f(x);let a=hi-ratio*(hi-lo),b=lo+ratio*(hi-lo);for(let i=0;i<70;i++){const va=score(a),vb=score(b);if(!Number.isFinite(va)||!Number.isFinite(vb))break;if(va<vb){hi=b;b=a;a=hi-ratio*(hi-lo);}else{lo=a;a=b;b=lo+ratio*(hi-lo);}}return (lo+hi)/2;}
export function analyzeExtrema(source,{lo=-10,hi=10,angle='rad'}={}){
 range(lo,hi);const formula=compileExpression(source,angle),f=x=>formula.eval(x),r=rational(source,angle),p=polynomialCoefficients(source);
 if(/\b(floor|ceil)\s*\(/.test(source))throw Error('Floor and ceiling have whole intervals of equal values. Use a continuous expression for turning-point analysis.');
 const features=r?rationalFeatures(r,lo,hi):{vertical:[],holes:[],lines:[]};
 const excluded=x=>[...features.vertical,...features.holes].some(point=>Math.abs(point.x-x)<=1e-9*Math.max(1,hi-lo));
 let derivative=null;try{derivative=symbolicDerivative(source,angle).source;}catch{}
 let critical=[],stationary=null,sampled=!r,hasUndefined=false,sampleCandidates=[];
 if(r){stationary=add(multiply(diff(r.n),r.d),multiply(r.n,diff(r.d)),-1);critical=polynomialRoots(stationary,lo,hi);}
 else{
  const count=1600,step=(hi-lo)/count,values=Array.from({length:count+1},(_,i)=>f(i===count?hi:lo+i*step));
  hasUndefined=values.some(v=>!Number.isFinite(v));
  const finite=values.map((y,i)=>({x:i===count?hi:lo+i*step,y,kind:'Sampled value'})).filter(p=>Number.isFinite(p.y)).sort((a,b)=>a.y-b.y);
  if(finite.length)sampleCandidates=[finite[0],finite.at(-1)];
  for(let i=1;i<count;i++){
   const [left,mid,right]=[values[i-1],values[i],values[i+1]];if(![left,mid,right].every(Number.isFinite))continue;
   const maximum=mid>left&&mid>=right,minimum=mid<left&&mid<=right;
   if(maximum||minimum)critical.push(refine(f,lo+(i-1)*step,lo+(i+1)*step,maximum));
  }
 }
 const candidates=[],turning=[],tolerance=1e-8*Math.max(1,hi-lo);
 for(const x of unique([lo,...critical,hi],tolerance)){
  let y=f(x);if(!Number.isFinite(y)||excluded(x))continue;if(p&&zero(p,x))y=0;
  const endpoint=x===lo||x===hi;let kind=endpoint?'Endpoint':'Stationary point';
  if(!endpoint){
   const distance=Math.min(x-lo,hi-x),h=Math.min(distance/2,Math.max(1e-5*Math.max(1,Math.abs(x)),(hi-lo)*1e-5));
   const left=r?at(stationary,x-h):y-f(x-h),right=r?at(stationary,x+h):f(x+h)-y;
   if(Number.isFinite(left)&&Number.isFinite(right)){if(left>0&&right<0)kind='Local maximum';else if(left<0&&right>0)kind='Local minimum';else if(!r)continue;}
  }
  const point={x,y,kind};candidates.push(point);if(!endpoint)turning.push(point);
 }
 candidates.push(...sampleCandidates);candidates.sort((a,b)=>a.y-b.y);
 let below=false,above=false;
 for(const pole of features.vertical){const signs=[];if(pole.x>lo)signs.push(pole.left);if(pole.x<hi)signs.push(pole.right);above ||= signs.includes(1);below ||= signs.includes(-1);}
 const continuous=!!r&&!features.vertical.length&&!features.holes.length;
 let quadratic=null;
 if(p?.length===3&&p[2]!==0){const [c,b,a]=p,x=-b/(2*a),y=f(x);if(Number.isFinite(x)&&Number.isFinite(y))quadratic={a,b,c,x,y,kind:a<0?'maximum':'minimum',vertexExpression:'-('+String(b)+')/(2*('+String(a)+'))'};}
 return {lo,hi,source,derivative,sampled,continuous,hasUndefined,...features,endpoints:candidates.filter(p=>p.kind==='Endpoint'),turning:turning.slice(0,100),truncated:turning.length>100,
  lowest:below?{unbounded:true}:candidates[0]??null,highest:above?{unbounded:true}:candidates.at(-1)??null,
  constant:!!stationary&&stationary.every(v=>v===0)&&continuous,quadratic};
}
export function verticalThrow(initialSpeed=15.77,gravity=9.8){
 if(!Number.isFinite(initialSpeed)||initialSpeed<=0||!Number.isFinite(gravity)||gravity<=0)throw Error('Enter a positive upward speed and positive gravity.');
 const peakTime=initialSpeed/gravity,height=initialSpeed*initialSpeed/(2*gravity),airtime=2*peakTime;
 if(![peakTime,height,airtime].every(Number.isFinite)||airtime>1e6||airtime<1e-8)throw Error('Use values that give a flight time between 0.00000001 and 1,000,000 seconds.');
 return {initialSpeed,gravity,peakTime,height,airtime,source:String(initialSpeed)+'*x-0.5*'+String(gravity)+'*x^2'};
}
