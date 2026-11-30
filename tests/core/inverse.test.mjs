import assert from 'node:assert/strict';
import {evaluateInverse,inverseExpressions} from '../../src/core/analysis/inverse.js';
import {compileExpression} from '../../src/core/expression/compile.js';

function check(source,y,expected,{lo=-10,hi=10,angle='rad'}={}){
 const result=evaluateInverse(source,{y,lo,hi,angle});
 assert.equal(result.roots.length,expected.length,JSON.stringify({source,y,actual:result.roots,expected}));
 result.roots.forEach((r,i)=>{assert.ok(Math.abs(r.x-expected[i])<1e-7,source+': '+r.x);assert.ok(Math.abs(compileExpression(source,angle).eval(r.x)-y)<1e-7);});
 return result;
}
check('2*x+3',7,[2]);
assert.ok(check('x^2',4,[-2,2]).roots.every(r=>r.exact));
check('x^2',-1,[]);check('x^2',0,[0]);
check('x^2+2*x',4,[-1-Math.sqrt(5),-1+Math.sqrt(5)]);
check('(x-0.123)^2',0,[.123]);check('(x-0.123)^2+1e-12',0,[]);
check('x^3',-8,[-2]);check('x^(-2)',.25,[-2,2]);
check('1/x',0,[]);check('1/x',2,[.5]);check('1/(x-0.123)',0,[]);
check('sqrt(x)',2,[4]);check('sqrt(x)',-2,[]);check('sqrt(x)',-1e-16,[]);
check('abs(x)',3,[-3,3]);check('abs(x)',-1e-16,[]);
check('abs(sqrt(x))',2,[4]);
check('exp(x)',2,[Math.log(2)]);check('exp(x)',0,[]);
check('ln(x)',2,[Math.exp(2)]);check('log(x,2)',3,[8]);check('log(x)',1,[10]);
check('2^x',8,[3]);check('root(x,3)',-2,[-8]);
check('sin(x)',.5,[Math.PI/6,5*Math.PI/6],{lo:0,hi:Math.PI});
assert.ok(check('sin(x)',.5,[30,150],{lo:-180,hi:180,angle:'deg'}).roots.every(r=>!r.exact));
check('sin(x)',2,[]);check('tan(x)',0,[-Math.PI,0,Math.PI],{lo:-4,hi:4});
check('x^2',4,[2],{lo:0,hi:2});check('x^2',4,[],{lo:0,hi:1});
check('sin(x)+0.15*x^2',0,[0],{lo:0,hi:2});
assert.equal(evaluateInverse('5',{y:5}).all,true);
assert.equal(evaluateInverse('x-x+5',{y:5}).all,true);
assert.equal(evaluateInverse('5',{y:4}).all,false);
assert.ok(evaluateInverse('x/x',{y:1}).notes.length);
assert.throws(()=>evaluateInverse('x',{y:1,lo:2,hi:1}),/range/);
assert.throws(()=>evaluateInverse('x',{y:NaN}),/finite/);
assert.throws(()=>evaluateInverse('floor(x)',{y:1}),/intervals/);
assert.equal(inverseExpressions('sin(x)+0.15*x^2').branches.length,0);
assert.equal(inverseExpressions('sin(sin(x))').branches.length,0);
assert.equal(inverseExpressions('x^2').branches.length,2);
console.log('PASS: inverse expressions, multiple roots, exact values, tangencies, empty ranges, real domains, poles, constants, logarithm bases and angle units.');
