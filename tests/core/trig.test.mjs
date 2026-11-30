import assert from 'node:assert/strict';
import {trigCases,solveTriangle,readTrigValue} from '../../src/core/trig/triangle.js';
import {exactResult} from '../../src/core/algebra/exact.js';
const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol*Math.max(1,Math.abs(b)),`${a} should equal ${b}`);
function verify(t){close(t.A+t.B+t.C,180);close(t.a/Math.sin(t.A*Math.PI/180),t.b/Math.sin(t.B*Math.PI/180));close(t.a*t.a,t.b*t.b+t.c*t.c-2*t.b*t.c*Math.cos(t.A*Math.PI/180));}
for(const [key,config] of Object.entries(trigCases))for(const s of solveTriangle(key,config.defaults))verify(s.triangle);
for(const key of ['ab','ac','bc']){const t=solveTriangle(key,{a:3,b:4,c:5})[0].triangle;close(t.a,3);close(t.b,4);close(t.c,5);close(t.A,36.869897645844);close(t.C,90);}
let result=solveTriangle('Ac',{A:30,c:10})[0];close(result.triangle.a,5);assert.equal(exactResult(result.expressions.a,{angle:'deg',expected:5}),'5');
result=solveTriangle('Ac',{A:30,c:'1/3'})[0];close(result.triangle.a,1/6);assert.match(exactResult(result.expressions.a,{angle:'deg',expected:1/6}),/6/);
close(solveTriangle('Ac',{A:30,c:'2,77'})[0].triangle.a,1.385);
for(const [caseId,raw] of [['Ac',{A:90,c:10}],['ab',{a:0,b:4}],['ac',{a:5,c:4}],['bc',{b:5,c:5}],['aas',{A:100,B:90,a:2}],['sss',{a:1,b:2,c:3}],['sss',{a:1,b:2,c:4}],['ssa',{a:2,b:10,A:30}],['ssa',{a:7,b:10,A:130}]])assert.throws(()=>solveTriangle(caseId,raw),Error);
assert.equal(solveTriangle('ssa',{a:7,b:10,A:30}).length,2);assert.equal(solveTriangle('ssa',{a:5,b:10,A:30}).length,1);assert.equal(solveTriangle('ssa',{a:12,b:10,A:30}).length,1);
assert.throws(()=>readTrigValue('1/0'));assert.throws(()=>readTrigValue(''));assert.throws(()=>readTrigValue('sin(30)'));assert.throws(()=>readTrigValue('-3'));
// Recover triangles from independent coordinates, including obtuse and differently scaled cases.
for(const [x,y] of [[1,3],[-2,4],[8,2],[2,.01]])for(const scale of [.001,1,10000]){const a=Math.hypot(x-5,y)*scale,b=Math.hypot(x,y)*scale,c=5*scale,A=Math.atan2(y,x)*180/Math.PI;const t=solveTriangle('sss',{a,b,c})[0].triangle;verify(t);close(t.A,A,1e-7);const s=solveTriangle('sas',{b,c,A})[0].triangle;close(s.a,a,1e-7);}
console.log('PASS: all right/general cases, sine/cosine identities, exact fractions, comma decimals, obtuse/scaled triangles, SSA zero/one/two solutions, invalid and degenerate inputs.');
