import {parse, ConstantNode, SymbolNode} from 'mathjs';
import {simplifyAlgebra} from './simplify.js';
import {compileExpression,fmt} from '../expression/compile.js';
import {estimateLimit} from '../calculus/numeric.js';
import {limitAtInfinity,limitValue} from '../calculus/limit-infinity.js';
import {normalizeAlgebraSymbol} from '../symbols/algebra-symbols.js';

export function normalizeLimitVariable(input){
 return normalizeAlgebraSymbol(input);
}

export function algebraLimit(source, variableInput, point, direction='both'){
 const variable=normalizeLimitVariable(variableInput);
 if(typeof point!=='number'||Number.isNaN(point))throw Error('Enter a finite number, +∞ or −∞.');
 if(!['both','left','right'].includes(direction))throw Error('Choose a limit direction.');
 const algebra=simplifyAlgebra(source);
 if(!algebra.variables.includes(variable))throw Error('The expression does not contain '+variableInput+'. Choose a matching variable, or use Insert variable to add it.');
 if(!Number.isFinite(point)){
  if(algebra.variables.some(s=>s!==variable))return {algebra,kind:'unresolved',note:'Give other symbols numerical values before evaluating a limit at infinity.'};
  const canonical=parse(source).transform(n=>n.isSymbolNode&&n.name===variable?new SymbolNode('x'):n).toString();
  const result=limitAtInfinity(canonical,point);
  return {algebra,kind:result.ok?'analytic':'unresolved',value:result.ok?limitValue(result.value):undefined,note:result.note};
 }
 const substitution=parse(algebra.source).transform(n=>n.isSymbolNode&&n.name===variable?new ConstantNode(point):n).toString();
 // Rational expressions are continuous after removable factors have been cancelled.
 // A function atom may hide a jump, so never infer an exact limit through it.
 if(!algebra.hasFunctions){
  try{
   const atPoint=simplifyAlgebra(substitution);
   if(!atPoint.variables.includes(variable))return {algebra,kind:'exact',value:atPoint.source,direction};
  }catch{ /* A pole or another unresolved substitution may have a one-sided limit. */ }
 }
 // Numeric sampling is an explicitly approximate fallback for a single free variable.
 if(algebra.variables.length===1){
  try{
   const sampled=parse(source).transform(n=>n.isSymbolNode&&n.name===variable?new SymbolNode('x'):n).toString();
   const f=compileExpression(sampled,'rad').eval;
   const estimate=estimateLimit(x=>f(x),point,direction);
   if(estimate.ok)return {algebra,kind:'estimate',value:Number.isFinite(estimate.value)?fmt(estimate.value):estimate.value>0?'+∞':'−∞',direction};
   if(direction==='both'&&estimate.left.ok&&estimate.right.ok)return {algebra,kind:'different',left:limitValue(estimate.left.value),right:limitValue(estimate.right.value),direction};
  }catch{ /* Some quantities cannot be sampled without values for other symbols. */ }
 }
 return {algebra,kind:'unresolved',direction};
}
