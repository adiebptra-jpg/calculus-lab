import {parse,SymbolNode} from 'mathjs';
import nerdamer from 'nerdamer/all.js';
import {isAlgebraSymbol} from '../symbols/algebra-symbols.js';
const functions=new Set(['sin','cos','tan','asin','acos','atan','sqrt','root','nthRoot','ln','log','abs','exp','floor','ceil']);
export function simplifyAlgebra(source){
 if(!source.trim())throw Error('Enter an expression first.');
 if(source.length>600)throw Error('Use an expression of up to 600 characters.');
 const node=parse(source),symbols=new Set(),conditions=new Set();let count=0,hasFunctions=false;
 node.traverse((n,path,parent)=>{
  if(++count>120)throw Error('This expression is too large. Simplify a smaller part first.');
  if(!['ConstantNode','SymbolNode','OperatorNode','ParenthesisNode','FunctionNode'].includes(n.type))throw Error('Enter an expression, without an equals sign, assignment or list.');
  if(n.isConstantNode&&!Number.isFinite(n.value))throw Error('Use finite real numbers.');
  if(n.isOperatorNode&&!['+','-','*','/','^'].includes(n.op))throw Error('Use addition, subtraction, multiplication, fractions and powers.');
  if(n.isFunctionNode){if(!functions.has(n.name))throw Error('Unknown function: '+n.name);hasFunctions=true;}
  if(n.isSymbolNode&&!(parent?.isFunctionNode&&path==='fn')){
   if(!isAlgebraSymbol(n.name))throw Error('Use letters, Greek symbols, two-letter names, Δx or primed symbols such as u′.');
   if(!['pi','e'].includes(n.name))symbols.add(n.name);
  }
  if(n.isOperatorNode&&n.op==='/'&&!(n.args[1].isConstantNode&&n.args[1].value!==0))conditions.add(n.args[1].toString());
  if(n.isOperatorNode&&n.op==='^'){
   const exponent=Number(n.args[1].toString());
   if(exponent<0)conditions.add(n.args[0].toString());
   if(!Number.isInteger(exponent))hasFunctions=true;
  }
 });
 // Encode every symbol and preserve function calls and non-integer powers.
 // The rational algebra engine therefore never changes root/log/trig semantics.
 const stored=new Map(),ids=new Map();
 function atom(n){const key=n.toString();if(!ids.has(key)){const id='qvar'+ids.size;ids.set(key,id);stored.set(id,n);}return new SymbolNode(ids.get(key));}
 function protect(n){if(n.isSymbolNode||n.isFunctionNode)return atom(n);if(n.isOperatorNode&&n.op==='^'&&!Number.isInteger(Number(n.args[1].toString())))return atom(n);return n.map(protect);}
 const protectedNode=protect(node);
 const par=s=>'('+s+')',mul=(a,b)=>a==='1'?b:b==='1'?a:par(a)+'*'+par(b);
 function fraction(n){
  if(n.isParenthesisNode)return fraction(n.content);
  if(!n.isOperatorNode)return {n:n.toString(),d:'1',cost:1};
  const a=fraction(n.args[0]);if(n.args.length===1)return {...a,n:n.op==='-'?'-'+par(a.n):a.n};
  const b=fraction(n.args[1]);let out;
  if(n.op==='+'||n.op==='-')out={n:par(mul(a.n,b.d))+n.op+par(mul(b.n,a.d)),d:mul(a.d,b.d),cost:a.cost*b.cost*2};
  if(n.op==='*')out={n:mul(a.n,b.n),d:mul(a.d,b.d),cost:a.cost*b.cost};
  if(n.op==='/')out={n:mul(a.n,b.d),d:mul(a.d,b.n),cost:a.cost*b.cost};
  if(n.op==='^'){const k=Number(n.args[1].toString());if(!Number.isInteger(k)||Math.abs(k)>8)throw Error('Use integer powers between −8 and 8 for expanded algebra.');const power=s=>s==='1'?'1':par(s)+'^'+Math.abs(k);out={n:power(k<0?a.d:a.n),d:power(k<0?a.n:a.d),cost:a.cost**Math.abs(k)};}
  if(out.cost>256||out.n.length+out.d.length>12000)throw Error('Expansion would be too large. Simplify a smaller part first.');return out;
 }
 const trim=n=>n.isParenthesisNode?trim(n.content):n.map(trim);
 const restore=s=>trim(parse(s).transform(n=>n.isSymbolNode&&stored.has(n.name)?stored.get(n.name).cloneDeep():n)).toString();
 const asSource=(n,d)=>d==='1'?n:'('+n+')/('+d+')';
 try{
  const combined=fraction(protectedNode);
  const numerator=nerdamer('expand('+combined.n+')').toString();
  const denominator=nerdamer(combined.d).toString();
  if(denominator==='0')throw Error('A denominator is identically zero. This expression is undefined.');
  const factoredNumerator=nerdamer('factor('+numerator+')').toString();
  const factoredDenominator=nerdamer('factor('+denominator+')').toString();
  const rational=nerdamer(asSource(factoredNumerator,factoredDenominator));
  const final=restore(asSource(rational.numerator().toString(),rational.denominator().toString()));
  return {source:final,original:source,variables:[...symbols],conditions:[...conditions],hasFunctions,steps:[
   {title:'Start with the expression',source},
   {title:combined.d==='1'?'Distribute products':'Combine over a common denominator',source:restore(asSource(combined.n,combined.d))},
   {title:'Expand and collect like terms',source:restore(asSource(numerator,denominator))},
   {title:'Cancel common factors where allowed',source:final}
  ]};
 }catch(e){if(/too large|integer powers|identically/.test(e.message))throw e;throw Error('Could not simplify this expression safely. Check for zero denominators or simplify a smaller part.');}
}
