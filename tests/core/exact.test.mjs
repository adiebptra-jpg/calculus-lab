import assert from 'node:assert/strict';
import {exactResult} from '../../src/core/algebra/exact.js';
import {compileExpression} from '../../src/core/expression/compile.js';
import {derivative,integrate} from '../../src/core/calculus/numeric.js';
import {sourceToLatex} from '../../src/core/format/latex.js';
const cases=[
 ['log(x,sqrt(5))',30,'rad','value','(2*ln(30))/(ln(5))'],
 ['log(x,sqrt(5))',30,'rad','derivative','(1)/(15*ln(5))'],
 ['x/3',1,'rad','value','(1)/(3)'],
 ['sqrt(x)',8,'rad','value','2*sqrt(2)'],
 ['sin(x)',30,'deg','value','(1)/(2)'],
 ['sin(x)',30,'deg','derivative','(pi*sqrt(3))/(360)'],
 ['sin(sqrt(2)*x)',3,'rad','derivative','cos(3*sqrt(2))*sqrt(2)'],
 ['sin(pi*x)',1,'rad','derivative','-pi'],
 ['0.1+0.2',0,'rad','value','(3)/(10)'],
 ['x^2',0,'rad','integral','(1)/(3)',1],
 ['x^2',1,'rad','integral','(-1)/(3)',0],
 ['abs(x)',0,'rad','derivative',null],
 ['sqrt(x)',-1,'rad','value',null],
 ['1/x',0,'rad','value',null],
 ['ln(x)',-1,'rad','value',null],
 ['root(x,3)',-8,'rad','value','root((-8),3)'],
];
for(const [source,x,angle,operation,want,upper] of cases){
 const f=compileExpression(source,angle);
 const expected=operation==='derivative'?derivative(x=>f.eval(x),x):operation==='integral'?integrate(x=>f.eval(x),x,upper):f.eval(x);
 const answer=exactResult(source,{x,angle,operation,expected,upper});
 assert.equal(answer,want,source+' '+operation);
 if(answer)assert.ok(sourceToLatex(answer).length);
}
console.log('Passed '+cases.length+' exact-result checks, including domains, degree derivatives, and reversed integration bounds.');
