import {parse} from 'mathjs';
import {compileExpression,fmt} from '../expression/compile.js';
import {rational} from '../analysis/curve-analysis.js';

export function parseLimitPoint(raw){
 const text=String(raw).trim().replaceAll('−','-');
 if(/^[+]?(?:∞|inf(?:inity)?)$/i.test(text))return Infinity;
 if(/^-(?:∞|inf(?:inity)?)$/i.test(text))return -Infinity;
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)||!Number.isFinite(Number(text)))throw Error('Enter a finite number, +∞ or −∞.');
 return Number(text);
}
export const limitValue=value=>value===Infinity?'+∞':value===-Infinity?'−∞':fmt(value);

// Apply analytic rules only. Finite samples cannot establish a limit at infinity.
// null means unresolved, including domain failures and indeterminate forms.
export function limitAtInfinity(source,point,angle='rad'){
 if(point!==Infinity&&point!==-Infinity)throw Error('Choose +∞ or −∞.');
 const formula=compileExpression(source,angle);
 if([...formula.symbols].some(s=>s!=='x'))return unresolved();
 const direction=Math.sign(point);
 function visit(node){
  const r=rational(node.toString(),angle);
  if(r){
   if(r.n.every(v=>v===0))return 0;
   const degree=r.n.length-r.d.length,ratio=r.n.at(-1)/r.d.at(-1);
   if(!Number.isFinite(ratio)||ratio===0)return null; // coefficient overflow/underflow
   return degree<0?0:degree===0?ratio:Math.sign(ratio)*(direction<0&&degree%2?-1:1)*Infinity;
  }
  if(node.isParenthesisNode)return visit(node.content);
  if(node.isOperatorNode){
   const a=visit(node.args[0]);if(a===null)return null;
   if(node.args.length===1)return node.op==='-'?-a:node.op==='+'?a:null;
   const b=visit(node.args[1]);if(b===null)return null;
   // Division by a limit of zero needs sign/rate information not retained here.
   if(node.op==='/'&&b===0)return null;
   if(node.op==='^'){
    // Use only constant powers whose real domain is established on the tail.
    let variable=false;node.args[1].traverse(n=>{if(n.isSymbolNode&&n.name==='x')variable=true;});
    if(variable||!Number.isFinite(b)||a===0)return null;
    if(a<0&&!Number.isInteger(b))return null;
   }
   const value=node.op==='+'?a+b:node.op==='-'?a-b:node.op==='*'?a*b:node.op==='/'?a/b:node.op==='^'?a**b:NaN;
   // Overflow of finite operands is not evidence of an infinite limit.
   return Number.isNaN(value)||(!Number.isFinite(value)&&Number.isFinite(a)&&Number.isFinite(b))?null:value;
  }
  if(node.isFunctionNode){
   const a=visit(node.args[0]);if(a===null)return null;
   const name=node.name;
   if(name==='abs')return Math.abs(a);
   if(name==='sqrt')return a>0?Math.sqrt(a):null;
   if(name==='exp')return a===Infinity?Infinity:a===-Infinity?0:Number.isFinite(Math.exp(a))?Math.exp(a):null;
   if(name==='ln')return a>0?Math.log(a):null;
   if(name==='log'){
    const b=node.args.length===1?10:visit(node.args[1]);
    if(a<=0||b===null||!Number.isFinite(b)||b<=0||b===1)return null;
    return Math.log(a)/Math.log(b);
   }
   if(name==='atan')return Math.atan(a)/(angle==='deg'?Math.PI/180:1);
   if((name==='root'||name==='nthRoot')&&node.args.length===2){
    const n=visit(node.args[1]);
    let variable=false;node.args[1].traverse(v=>{if(v.isSymbolNode&&v.name==='x')variable=true;});
    if(variable||!Number.isInteger(n)||n===0||a===0||a<0&&Math.abs(n%2)!==1)return null;
    return a<0?-Math.pow(-a,1/n):Math.pow(a,1/n);
   }
   if(['sin','cos','tan','asin','acos'].includes(name)&&Number.isFinite(a)){
    const value=compileExpression(name+'('+String(a)+')',angle).eval();
    // Inverse trig endpoints require domain-side information.
    if(['asin','acos'].includes(name)&&Math.abs(a)>=1)return null;
    return Number.isFinite(value)?value:null;
   }
  }
  return null;
 }
 const value=visit(parse(formula.source));
 return value===null?unresolved():{ok:true,value,note:'Analytic limit using leading powers and supported limit rules.'};
}
function unresolved(){return {ok:false,note:'Unresolved: this expression may oscillate, leave the real domain, or require additional limit rules. No finite sampling is used as proof.'};}
