import {parse,SymbolNode} from 'mathjs';
import nerdamer from 'nerdamer/all.js';
import {compileExpression} from '../expression/compile.js';

const cache=new Map();
// Translate the calculator's log bases and angle units before symbolic work.
function symbolicSource(source,angle){
 function visit(n){
  if(n.isFunctionNode){
   const args=n.args.map(visit),name=n.fn.name;
   if(name==='ln')return 'log('+args[0]+')';
   if(name==='log')return 'log('+args[0]+')/log('+(args[1]??'10')+')';
   if(['root','nthRoot'].includes(name))throw Error('Keep real-root conventions.');
   if(angle==='deg'&&['sin','cos','tan'].includes(name))return name+'(('+args[0]+')*pi/180)';
   if(angle==='deg'&&['asin','acos','atan'].includes(name))return '(180/pi)*'+name+'('+args[0]+')';
   return name+'('+args.join(',')+')';
  }
  if(n.isParenthesisNode)return '('+visit(n.content)+')';
  if(n.isOperatorNode)return '('+(n.args.length===1?n.op+visit(n.args[0]):n.args.map(visit).join(n.op))+')';
  return n.toString();
 }
 return visit(parse(source));
}
function readable(expression){
 const n=expression.numerator().toString(),d=expression.denominator().toString();
 return (d==='1'?n:'('+n+')/('+d+')').replace(/\blog\(/g,'ln(');
}
function protectConstants(source){
 const atoms=new Map();
 function visit(n){
  let variable=false;n.traverse(child=>{if(child.isSymbolNode&&child.name==='x')variable=true;});
  if(!variable&&!n.isConstantNode){const name='qexactconstant'+atoms.size;atoms.set(name,n.toString());return new SymbolNode(name);}
  return n.map((child,path)=>path==='fn'?child:visit(child));
 }
 const expression=visit(parse(source)).toString();
 return {expression,restore:s=>s.replace(/\bqexactconstant\d+\b/g,name=>'('+atoms.get(name)+')')};
}
// Never turn a rounded numeric answer into a supposedly exact fraction.
export function exactResult(source,{x=0,angle='rad',operation='value',upper,expected}={}){
 if(!Number.isFinite(expected))return null;
 const key=JSON.stringify([source,x,angle,operation,upper]);
 if(cache.has(key))return cache.get(key);
 let answer=null;
 try{
  compileExpression(source,angle);
  let expression=symbolicSource(source,angle);
  let restore=s=>s;
  if(operation!=='value'){const protectedExpression=protectConstants(expression);expression=protectedExpression.expression;restore=protectedExpression.restore;}
  if(operation==='derivative'){
   if(/\b(abs|floor|ceil)\s*\(/.test(source))throw Error('Use the numerical differentiability check.');
   expression=nerdamer.diff(expression,'x').toString();
  }
  let value;
  if(operation==='integral'){
   if(/\b(abs|floor|ceil|tan)\s*\(/.test(source))throw Error('Keep numerical integration.');
   const primitive=nerdamer.integrate(expression,'x').toString();
   if(/integrate/.test(primitive))throw Error('Unresolved integral.');
   value=nerdamer('('+nerdamer(primitive,{x:String(upper)}).toString()+')-('+nerdamer(primitive,{x:String(x)}).toString()+')');
  }else value=nerdamer(expression,{x:String(x)});
  const result=readable(nerdamer(restore(value.toString())));
  if(result.length>600||/\b(?:i|Infinity|NaN|undefined|integrate|diff|x)\b/.test(result))throw Error('Unresolved exact value.');
  const check=compileExpression(result,'rad').eval();
  if(!Number.isFinite(check)||Math.abs(check-expected)>1e-7*Math.max(1,Math.abs(expected)))throw Error('Symbolic value disagrees with numerical value.');
  answer=result;
 }catch{
  // Direct substitution remains an exact form even when simplification is unavailable.
  if(operation==='value'&&angle==='rad')answer=source.replace(/\bx\b/g,'('+String(x)+')');
 }
 if(cache.size>150)cache.clear();
 cache.set(key,answer);return answer;
}
