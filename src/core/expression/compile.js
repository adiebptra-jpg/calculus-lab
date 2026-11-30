import {math} from './math.js';
const fnNames=new Set(['sin','cos','tan','asin','acos','atan','sqrt','root','nthRoot','log','ln','exp','abs','floor','ceil']);
export const fmt=v=>Number.isFinite(v)?Number(v.toPrecision(7)).toString():String(v);
export function compileExpression(input,angle='rad'){
 if(typeof input!=='string'||input.length>400)throw Error('Use an expression of up to 400 characters.');
 const source=input.trim().replaceAll('π','pi').replaceAll('²','^2').replaceAll('³','^3').replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').replaceAll('≤','<=').replaceAll('≥','>=');
 if(!source)throw Error('Enter a function or equation first.');
 const symbols=new Set();let count=0;
 const node=math.parse(source);
 node.traverse(n=>{if(++count>150)throw Error('Please simplify this expression.');if(!['OperatorNode','ConstantNode','SymbolNode','FunctionNode','ParenthesisNode'].includes(n.type))throw Error('Use numbers, x, y, z, and the supported math functions.');if(n.type==='OperatorNode'&&!['+','-','*','/','^'].includes(n.op))throw Error('That operation is not supported here.');if(n.type==='ConstantNode'&&typeof n.value!=='number')throw Error('Use numeric values.');if(n.type==='FunctionNode'&&!fnNames.has(n.fn.name))throw Error('Unknown function: '+n.fn.name);if(n.type==='SymbolNode'){if(!['x','y','z','pi','e',...fnNames].includes(n.name))throw Error('Unknown symbol: '+n.name);if(['x','y','z'].includes(n.name))symbols.add(n.name);}});
 const factor=angle==='deg'?Math.PI/180:1;
 const scope={pi:Math.PI,e:Math.E,sin:x=>Math.sin(x*factor),cos:x=>Math.cos(x*factor),tan:x=>Math.abs(Math.cos(x*factor))<1e-13?NaN:Math.tan(x*factor),asin:x=>Math.asin(x)/factor,acos:x=>Math.acos(x)/factor,atan:x=>Math.atan(x)/factor,sqrt:Math.sqrt,root:(x,n)=>n&&Number.isInteger(n)&&Math.abs(n%2)===1&&x<0?-Math.pow(-x,1/n):Math.pow(x,1/n),ln:Math.log,log:(x,b=10)=>(x>0&&b>0&&b!==1)?Math.log(x)/Math.log(b):NaN,exp:Math.exp,abs:Math.abs,floor:Math.floor,ceil:Math.ceil};scope.nthRoot=scope.root;
 const compiled=node.compile();
 return {source,symbols,eval(x=0,y=0,z=0){try{const v=compiled.evaluate({...scope,x,y,z});return typeof v==='number'&&Number.isFinite(v)?v:NaN;}catch{return NaN;}}};
}
export function parseInput(input,dimension=2,angle='rad'){
 const clean=input.replaceAll('≤','<=').replaceAll('≥','>=');const match=clean.match(/<=|>=|=|<|>/g);
 if(match&&match.length!==1)throw Error('Enter one equation or inequality at a time.');
 let relation=match?.[0],left,right,formula;
 if(relation){[left,right]=clean.split(relation);if(!left.trim()||!right.trim())throw Error('Enter an expression on both sides.');}
 const target=dimension===2?'y':'z';
 if(!relation){formula=compileExpression(clean,angle);if(formula.symbols.has('z')||(dimension===2&&formula.symbols.has('y')))throw Error('Use an equation such as '+(dimension===2?'x^2+y^2=9.':'x^2+y^2+z^2=9.'));return {kind:'explicit',formula,source:input,legend:target+' = '+input};}
 const a=compileExpression(left,angle),b=compileExpression(right,angle);
 if(dimension===2&&(a.symbols.has('z')||b.symbols.has('z')))throw Error('Switch to 3D to use z.');
 if(relation==='='&&left.trim()===target&&!b.symbols.has(target))return {kind:'explicit',formula:b,source:input,legend:input};
 if(relation==='='&&right.trim()===target&&!a.symbols.has(target))return {kind:'explicit',formula:a,source:input,legend:input};
 formula={eval:(x,y,z)=>a.eval(x,y,z)-b.eval(x,y,z)};
 return {kind:'implicit',formula,relation,region:relation!=='=',inside:v=>relation.includes('<')?v<=0:v>=0,source:input,legend:input};
}
