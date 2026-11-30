import {parse} from 'mathjs';
import nerdamer from 'nerdamer/all.js';
import {compileExpression} from '../expression/compile.js';
import {findIntersections,polynomialCoefficients} from './intersections.js';
import {exactResult} from '../algebra/exact.js';

const cache=new Map();
const hasX=n=>{let found=false;n.traverse(v=>{if(v.isSymbolNode&&v.name==='x')found=true;});return found;};
const unwrap=n=>n.isParenthesisNode?unwrap(n.content):n;
function conditionsHold(conditions,y,angle){
 return conditions.every(condition=>{
  const parts=condition.split(/ (≤|≥|>|≠) /),values=parts.filter((_,i)=>i%2===0).map(s=>compileExpression(s.replace(/\bk\b/g,'0'),angle).eval(0,y));
  if(!values.every(Number.isFinite))return false;
  for(let i=1;i<parts.length;i+=2){const a=values[(i-1)/2],b=values[(i+1)/2];if(!({'≤':a<=b,'≥':a>=b,'>':a>b,'≠':a!==b}[parts[i]]))return false;}
  return true;
 });
}

// Invert one operation at a time, preserving real roots and angle/log conventions.
// Repeated occurrences of x are handled separately for linear/quadratic polynomials.
export function inverseExpressions(source,angle='rad'){
 const key=angle+':'+source;if(cache.has(key))return cache.get(key);
 const original=compileExpression(source,angle);let periodic=false;
 function invert(node,target,depth=0,conditions=[]){
  if(depth>16)throw Error();const n=unwrap(node);
  if(n.isSymbolNode&&n.name==='x')return [{source:target,conditions}];
  const at=(child,value,extra=[])=>invert(child,value,depth+1,[...conditions,...extra]);
  if(n.isOperatorNode){
   if(n.args.length===1)return at(n.args[0],n.op==='-'?'-('+target+')':target);
   const [a,b]=n.args,ax=hasX(a),bx=hasX(b),as=a.toString(),bs=b.toString();
   if(ax===bx)throw Error();
   const constant=compileExpression(ax?bs:as,angle).eval();if(!Number.isFinite(constant))throw Error();
   if(n.op==='+')return at(ax?a:b,'('+target+')-('+(ax?bs:as)+')');
   if(n.op==='-')return at(ax?a:b,ax?'('+target+')+('+bs+')':'('+as+')-('+target+')');
   if(n.op==='*'&&constant!==0)return at(ax?a:b,'('+target+')/('+(ax?bs:as)+')');
   if(n.op==='/'&&constant!==0)return at(ax?a:b,ax?'('+target+')*('+bs+')':'('+as+')/('+target+')');
   if(n.op==='^'&&ax&&Number.isInteger(constant)&&constant!==0&&Math.abs(constant)<=9){
    const power=Math.abs(constant),value=constant<0?'1/('+target+')':target;
    const extra=constant<0?[target+' ≠ 0']:[];
    const root=power===1?value:power===2?'sqrt('+value+')':'root('+value+','+power+')';
    if(power%2===0)return [...at(a,root,[...extra,value+' ≥ 0']),...at(a,'-('+root+')',[...extra,value+' ≥ 0'])];
    return at(a,root,extra);
   }
   if(n.op==='^'&&bx&&constant>0&&constant!==1)return at(b,'ln('+target+')/ln('+as+')',[target+' > 0']);
  }
  if(n.isFunctionNode&&hasX(n.args[0])&&n.args.slice(1).every(v=>!hasX(v))){
   const [a,b]=n.args,name=n.fn.name;
   if(name==='sqrt')return at(a,'('+target+')^2',[target+' ≥ 0']);
   if(name==='abs')return [...at(a,target,[target+' ≥ 0']),...at(a,'-('+target+')',[target+' ≥ 0'])];
   if(name==='exp')return at(a,'ln('+target+')',[target+' > 0']);
   if(name==='ln')return at(a,'exp('+target+')');
   if(name==='log'){const base=b?compileExpression(b.toString(),angle).eval():10;if(!(base>0)||base===1)throw Error();return at(a,'('+(b?.toString()??'10')+')^('+target+')');}
   if(name==='root'||name==='nthRoot'){
    const power=b?compileExpression(b.toString(),angle).eval():NaN;
    if(!Number.isInteger(power)||power<=0||power>9)throw Error();
    return at(a,'('+target+')^'+power,power%2===0?[target+' ≥ 0']:[]);
   }
   if(['sin','cos','tan'].includes(name)){
    periodic=true;const half=angle==='deg'?'180':'pi',full=angle==='deg'?'360':'2*pi';
    const extra=['-1 ≤ '+target+' ≤ 1'];
    if(name==='sin')return [...at(a,'asin('+target+')+('+full+')*k',extra),...at(a,'('+half+')-asin('+target+')+('+full+')*k',extra)];
    if(name==='cos')return [...at(a,'acos('+target+')+('+full+')*k',extra),...at(a,'-acos('+target+')+('+full+')*k',extra)];
    return at(a,'atan('+target+')+('+half+')*k');
   }
  }
  throw Error();
 }
 let branches=[];
 if(original.symbols.has('x')){
  try{const node=parse(original.source);let periodicFunctions=0;node.traverse(n=>{if(n.isFunctionNode&&['sin','cos','tan'].includes(n.fn.name))periodicFunctions++;});if(periodicFunctions>1)throw Error();branches=invert(node,'y');}catch{
   periodic=false;
   const coefficients=polynomialCoefficients(original.source);
   if(coefficients&&coefficients.length>1&&coefficients.length<=3){
    try{branches=nerdamer.solve(original.source+'=y','x').symbol.elements.map(v=>({source:v.toString(),conditions:[]}));}catch{}
   }
  }
 }
 if(branches.some(b=>b.source.length>400)||branches.length>8)branches=[];
 const answer={branches,periodic};
 if(cache.size>80)cache.clear();cache.set(key,answer);return answer;
}

export function evaluateInverse(source,{y,lo=-10,hi=10,angle='rad',exact=true}={}){
 if(![y,lo,hi].every(Number.isFinite))throw Error('Enter finite values for the output and search bounds.');
 if(lo>=hi)throw Error('The search range must start below its end.');
 if(hi-lo>1e6||Math.max(Math.abs(lo),Math.abs(hi))>1e9)throw Error('Use a search width up to 1,000,000 and bounds within ±1,000,000,000.');
 const formula=compileExpression(source,angle),expressions=inverseExpressions(source,angle);
 if(/\b(floor|ceil)\s*\(/.test(source))throw Error('Floor and ceiling can give whole intervals of inputs. Inverse evaluation of these functions is not supported yet.');
 const valid=x=>{const value=formula.eval(x);return Number.isFinite(value)&&Math.abs(value-y)<=128*Number.EPSILON*Math.max(1,Math.abs(value),Math.abs(y));};
 const coefficients=polynomialCoefficients(formula.source);
 if(!formula.symbols.has('x')||coefficients?.length===1)return {...expressions,y,lo,hi,roots:[],sampled:false,all:valid(lo),notes:[]};
 const numerical=findIntersections([{...formula,source:formula.source},{source:String(y),eval:()=>y}],lo,hi);
 const analytic=expressions.branches.length>0&&!expressions.periodic;
 const roots=analytic?[]:numerical.points.map(p=>({x:p.x,exact:null}));
 for(const branch of expressions.branches){
  try{
   if(!conditionsHold(branch.conditions,y,angle))continue;
   // k=0 supplies a seed for periodic families; the range search finds other periods.
   const candidate=branch.source.replace(/\bk\b/g,'0'),x=compileExpression(candidate,angle).eval(0,y);
   if(!Number.isFinite(x)||x<lo||x>hi||!valid(x))continue;
   const existing=roots.find(r=>Math.abs(r.x-x)<1e-8*Math.max(1,hi-lo));
   const root=existing??{x,exact:null};root.x=x;
   if(exact){
    root.exact=exactResult(candidate.replace(/\by\b/g,'x'),{x:y,expected:x,angle});
    // Exact normalization writes trig terms in radians. Avoid showing those
    // terms under degree-mode formulas, where they would have another meaning.
    if(angle==='deg'&&/\b(?:sin|cos|tan|asin|acos|atan)\s*\(/.test(root.exact??''))root.exact=null;
   }
   if(!existing)roots.push(root);
  }catch{}
 }
 roots.sort((a,b)=>a.x-b.x);
 return {...expressions,y,lo,hi,roots:roots.slice(0,250),sampled:numerical.sampled&&!analytic,all:false,
  truncated:numerical.truncated||roots.length>250,
  notes:numerical.notes.length?['Matching values may also extend across intervals; isolated points do not describe every matching input.']:[]};
}
