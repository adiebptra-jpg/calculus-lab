import {parse} from 'mathjs';
import {isAlgebraSymbol} from '../symbols/algebra-symbols.js';
import {ComputeEngine} from '@cortex-js/compute-engine';
import {greekNames,capitalGreekNames,mathJsonGreek} from '../symbols/greek.js';
// Created on first use: the engine is large and most screens never need it.
let engine=null;
const ce={parse:(...args)=>(engine??=new ComputeEngine()).parse(...args)};
export function sourceToLatex(source){
 const relation=source.match(/<=|>=|=|<|>/)?.[0];
 if(relation){const [a,b]=source.split(relation);return sourceToLatex(a)+({'<=':'\\le ', '>=':'\\ge '}[relation]||relation)+sourceToLatex(b);}
 return parse(source).toTex({parenthesis:'auto',handler(node,options){if(node.type==='SymbolNode'){const prime=node.name.match(/^prime([1-3])_(.+)$/);if(prime)return parse(prime[2]).toTex(options)+'^{'+Array(Number(prime[1])).fill('\\prime').join(' ')+'}';}if(node.type==='SymbolNode'&&/^delta_[A-Za-z]$/.test(node.name))return '\\Delta '+node.name.slice(6);if(node.type==='SymbolNode'&&node.name==='e')return '\\exponentialE';if(node.type==='SymbolNode'&&(greekNames[node.name]||capitalGreekNames[node.name]))return '\\'+(greekNames[node.name]||capitalGreekNames[node.name]);if(node.type==='SymbolNode'&&/^[A-Za-z]{2}$/.test(node.name)&&node.name!=='pi')return '\\mathrm{'+node.name+'}';if(node.type==='SymbolNode'&&/^[A-Za-z]$/.test(node.name))return '{'+node.name+'}';if(node.type==='FunctionNode'){const args=node.args.map(a=>a.toTex(options));if(node.fn.name==='log')return '\\log_{'+(args[1]??'10')+'}\\left('+args[0]+'\\right)';if(node.fn.name==='ln')return '\\ln\\left('+args[0]+'\\right)';if(['root','nthRoot'].includes(node.fn.name))return '\\sqrt['+args[1]+']{'+args[0]+'}';}return undefined;}});
}
export function latexToSource(latex,algebra=false){
 if(!latex.trim())return '';if(/\\placeholder|\^\s*\{\s*\}/.test(latex))throw Error('Complete each empty exponent or box before plotting.');
 if(algebra)latex=latex.replace(/[′’]/g,"'").replace(/\\mathrm\{([A-Za-z]{2})\}/g,(_,name)=>'\\mathrm{pair'+name+'}');
 if(algebra)latex=latex.replace(/\\Delta\s*(?:\{\s*([A-Za-z])\s*\}|([A-Za-z]))/g,(_,a,b)=>'\\mathrm{inc'+(a||b)+'}');
 return jsonToSource(ce.parse(latex,{canonical:false}).json,algebra);
}
function jsonToSource(v,algebra=false){
 if(typeof v==='number')return String(v);
 if(typeof v==='string'){if(algebra&&/^pair[A-Za-z]{2}$/.test(v))return v.slice(4);if(algebra&&/^inc[A-Za-z]$/.test(v))return 'delta_'+v.slice(3);if(v==='Pi')return 'pi';if(mathJsonGreek[v])return mathJsonGreek[v];if(v==='ExponentialE')return 'e';if(algebra&&/^[A-Za-z]{1,2}$/.test(v))return v;if(/^[a-z]$/.test(v)||v==='C')return v;throw Error('Complete the expression using your selected symbols or the math keyboard.');}
 if(v&&typeof v==='object'&&!Array.isArray(v)){if('num'in v&&Number.isFinite(Number(v.num)))return String(v.num);if('sym'in v)return jsonToSource(v.sym,algebra);throw Error('Complete the expression before plotting.');}
 if(!Array.isArray(v))throw Error('Complete the expression before plotting.');
 const [name,...children]=v;if(name==='Error')throw Error('Complete each empty box before plotting.');
 if(name==='Prime'){
  const base=jsonToSource(children[0],algebra),prior=base.match(/^prime([1-3])_(.+)$/),order=Number(children[1]??1)+Number(prior?.[1]??0),symbol=prior?.[2]??base;
  if(!algebra||!isAlgebraSymbol(symbol)||['e','pi'].includes(symbol)||!Number.isInteger(order)||order<1||order>3)throw Error('In Algebra, add up to three prime marks after a symbol, such as u′. Use Functions & Graphs to calculate a function derivative.');
  return 'prime'+order+'_'+symbol;
 }
 const args=children.map(v=>jsonToSource(v,algebra));
 const binary={Add:'+',Subtract:'-',Multiply:'*',InvisibleOperator:'*',Divide:'/',Rational:'/',Power:'^',Equal:'=',LessEqual:'<=',GreaterEqual:'>=',Less:'<',Greater:'>'};
 if(name in binary){if(args.length<2)throw Error('Complete both parts of the expression.');return ['Equal','LessEqual','GreaterEqual','Less','Greater'].includes(name)?args.join(binary[name]):'('+args.join(binary[name])+')';}
 if(name==='Negate')return '(-'+args[0]+')';if(name==='Delimiter')return '('+args[0]+')';if(name==='Square')return '('+args[0]+')^2';
 const funcs={Sin:'sin',Cos:'cos',Tan:'tan',Arcsin:'asin',Arccos:'acos',Arctan:'atan',Sqrt:'sqrt',Root:'root',Ln:'ln',Log:'log',Abs:'abs',Exp:'exp',Floor:'floor',Ceil:'ceil',Ceiling:'ceil'};
 if(name==='Lb')return 'log('+args[0]+',2)';if(name==='Lg')return 'log('+args[0]+',10)';if(name in funcs)return funcs[name]+'('+args.join(',')+')';
 throw Error('This expression is not supported yet. Try the math keyboard.');
}
