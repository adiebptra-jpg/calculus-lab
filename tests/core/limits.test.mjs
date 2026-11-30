import assert from 'node:assert/strict';
import {limitAtInfinity,parseLimitPoint} from '../../src/core/calculus/limit-infinity.js';
import {algebraLimit} from '../../src/core/algebra/limit.js';
import {estimateLimit} from '../../src/core/calculus/numeric.js';
for(const text of ['∞','+∞','inf','Infinity','+INFINITY',' +inf '])assert.equal(parseLimitPoint(text),Infinity);
for(const text of ['−∞','-∞','-inf','-Infinity'])assert.equal(parseLimitPoint(text),-Infinity);
for(const text of ['', 'NaN','infinityx','∞+1','1e999','0x10','1/2'])assert.throws(()=>parseLimitPoint(text));
for(const text of ['0','-2','.5','2e3','−3'])assert.equal(parseLimitPoint(text),Number(text.replace('−','-')));
const cases=[['1/x',0,0],['(2*x^2+3)/(x^2-1)',2,2],['x',Infinity,-Infinity],['-x^3',-Infinity,Infinity],['x^2',Infinity,Infinity],['1/(x-1)',0,0],['(x^2-1)/(x-1)',Infinity,-Infinity],['0/(x-1)',0,0],['3',3,3],['(x+1)^2-x^2',Infinity,-Infinity],['exp(x)',Infinity,0],['exp(-x)',0,Infinity],['sqrt(x)',Infinity,null],['sqrt(x^2)',Infinity,Infinity],['ln(x)',Infinity,null],['ln(-x)',null,Infinity],['log(x,0.5)',-Infinity,null],['abs(x)',Infinity,Infinity],['root(x,3)',Infinity,-Infinity],['1/sqrt(x)',0,null],['sin(1/x)',0,0],['cos(1/x)',1,1],['sin(x)',null,null],['cos(x)',null,null],['tan(x)',null,null],['1/0',null,null],['0/0',null,null],['(x-x)/(x-x)',null,null],['sqrt(-x)',null,Infinity],['exp(x)/exp(x)',null,null],['exp(1/x)-1',0,0],['asin(1+1/x)',null,null]];
for(const [source,positive,negative]of cases)for(const [point,expected]of [[Infinity,positive],[-Infinity,negative]]){
 const r=limitAtInfinity(source,point);assert.equal(r.ok,expected!==null,source+' at '+point+': '+JSON.stringify(r));if(expected!==null)assert.equal(r.value,expected,source+' at '+point);
}
assert.ok(Math.abs(limitAtInfinity('atan(x)',Infinity).value-Math.PI/2)<1e-12);
assert.equal(limitAtInfinity('atan(x)',-Infinity,'deg').value,-90);
for(const variable of ['h','θ','delta_x','prime1_u']){
 const result=algebraLimit('1/'+variable,variable,Infinity);assert.equal(result.kind,'analytic');assert.equal(result.value,'0');
}
assert.equal(algebraLimit('(2*h^2+3)/(h^2-1)','h',-Infinity).value,'2');
assert.equal(algebraLimit('h^3','h',-Infinity).value,'−∞');
assert.equal(algebraLimit('a*h','h',Infinity).kind,'unresolved');
assert.equal(algebraLimit('sin(h)','h',Infinity).kind,'unresolved');
assert.equal(algebraLimit('(h^2-1)/(h-1)','h',1).value,'2');
assert.ok(Math.abs(estimateLimit(x=>Math.sin(x)/x,0).value-1)<1e-6);
assert.equal(estimateLimit(x=>1/x,0,'left').value,-Infinity);
assert.equal(estimateLimit(x=>1/x,0,'right').value,Infinity);
assert.equal(estimateLimit(x=>1/x,0,'both').ok,false);
console.log('PASS: ±infinity parsing; analytic rational/elementary limits; oscillation/domain/indeterminate safeguards; finite-limit regression; variable aliases.');
