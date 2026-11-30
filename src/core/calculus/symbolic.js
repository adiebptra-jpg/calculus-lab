import {math} from '../expression/math.js';
import nerdamer from 'nerdamer/all.js';
import {compileExpression} from '../expression/compile.js';
import {derivative} from './numeric.js';

export function antiderivative(source,angle){if(angle==='deg'&&/\b(sin|cos|tan|asin|acos|atan)\s*\(/.test(source))throw Error('Switch to radians for symbolic trigonometric integrals.');if(/\b(root|nthRoot|floor|ceil)\s*\(/.test(source))throw Error('Symbolic integration of this function is not available yet.');
 let s;
 // Nerdamer uses natural log; preserve our base-10 and explicit-base log semantics.
 const node=math.parse(source);s=node.transform(n=>{if(n.type==='FunctionNode'&&n.fn.name==='log'){const args=n.args;return math.parse('(log('+args[0].toString()+'))/(log('+(args[1]?.toString()??'10')+'))');}if(n.type==='FunctionNode'&&n.fn.name==='ln')return math.parse('log('+n.args[0].toString()+')');return n;}).toString();
 try{const answer=nerdamer.integrate(s,'x').toString();if(/integrate|NaN|undefined/.test(answer))throw Error();return answer.replace(/\blog\(/g,'ln(')+' + C';}catch{throw Error('No symbolic antiderivative found. Try a definite integral.');}}

export function symbolicDerivative(source,angle='rad'){
 compileExpression(source,angle);
 if(/\b(root|nthRoot|floor|ceil)\s*\(/.test(source))throw Error('A symbolic derivative is not available for this function yet.');
 const trig=['sin','cos','tan'],inverse=['asin','acos','atan'];
 function normalize(n){
 if(n.type==='FunctionNode'){
 const args=n.args.map(a=>normalize(a).toString()),name=n.fn.name;
 if(name==='ln')return math.parse('log('+args[0]+')');
 if(name==='log')return math.parse('log('+args[0]+')/log('+(args[1]??'10')+')');
 if(angle==='deg'&&trig.includes(name))return math.parse(name+'(('+args[0]+')*pi/180)');
 if(angle==='deg'&&inverse.includes(name))return math.parse('(180/pi)*'+name+'('+args[0]+')');
 return math.parse(name+'('+args.join(',')+')');
 }
 return n.map(child=>normalize(child));
 }
 const expression=normalize(math.parse(source));
 let d=math.derivative(expression,'x');
 d=d.transform(n=>{if(n.type==='FunctionNode'){
 const name=n.fn.name,arg=n.args[0]?.toString();
 if(name==='log')return math.parse('ln('+arg+')');
 if(name==='sec')return math.parse('(1/cos('+arg+'))');
 if(name==='csc')return math.parse('(1/sin('+arg+'))');
 if(name==='cot')return math.parse('(1/tan('+arg+'))');
 }return n;});
 const formula=compileExpression(d.toString(),'rad'),original=compileExpression(source,angle);
 return {source:d.toString(),degreeConversion:angle==='deg'&&/\b(sin|cos|tan|asin|acos|atan)\s*\(/.test(source),eval(x){
 if(!Number.isFinite(original.eval(x))||!Number.isFinite(derivative(a=>original.eval(a),x)))return NaN;
 return formula.eval(x);
 }};
}

// Treat functions as opaque terms so log bases, roots and angle units keep
// the calculator's semantics. Real-number rules avoid unsafe cancellations.
export function simplifyExpression(source){
 if(/[=<>≤≥]/.test(source))throw Error('Enter an expression without an equals or inequality sign.');
 const original=compileExpression(source);
 const terms=new Map(),lookup=new Map();
 function protect(node){
  if(node.type==='FunctionNode'){
   const key=node.toString();
   if(!lookup.has(key)){const id='term'+lookup.size;lookup.set(key,id);terms.set(id,node);}
   return new math.SymbolNode(lookup.get(key));
  }
  return node.map(protect);
 }
 const options={context:math.simplify.realContext,exactFractions:true};
 const protectedNode=protect(math.parse(original.source));
 const distributed=math.simplify(protectedNode,[
  'c1*(n1+n2) -> c1*n1+c1*n2',
  'c1*(n1-n2) -> c1*n1-c1*n2'
 ],{},options);
 let answer=math.simplify(distributed,{},options);
 answer=answer.transform(n=>n.type==='SymbolNode'&&terms.has(n.name)?terms.get(n.name).cloneDeep():n);
 const result=answer.toString();
 compileExpression(result);
 return {source:result};
}
