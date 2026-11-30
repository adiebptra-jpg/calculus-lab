import {parse} from 'mathjs';
import {inDomain} from './domain.js';
const trim=p=>{while(p.length>1&&p.at(-1)===0)p.pop();return p;};
function sum(a,b,sign=1){const p=Array(Math.max(a.length,b.length)).fill(0);for(let i=0;i<p.length;i++)p[i]=(a[i]||0)+sign*(b[i]||0);return trim(p);}
function product(a,b){if(a.length+b.length>10)throw Error();const p=Array(a.length+b.length-1).fill(0);for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)p[i+j]+=a[i]*b[j];return trim(p);}
function polynomial(source){
 function walk(n){
  if(n.type==='ParenthesisNode')return walk(n.content);
  if(n.type==='ConstantNode'&&Number.isFinite(n.value))return [n.value];
  if(n.type==='SymbolNode'){if(n.name==='x')return [0,1];if(n.name==='pi')return [Math.PI];if(n.name==='e')return [Math.E];throw Error();}
  if(n.type!=='OperatorNode')throw Error();const a=walk(n.args[0]);if(n.args.length===1)return n.op==='-'?a.map(v=>-v):a;
  const b=walk(n.args[1]);if(n.op==='+')return sum(a,b);if(n.op==='-')return sum(a,b,-1);if(n.op==='*')return product(a,b);
  if(n.op==='/'&&b.length===1&&b[0]!==0)return a.map(v=>v/b[0]);
  if(n.op==='^'&&b.length===1&&Number.isInteger(b[0])&&b[0]>=0&&b[0]<=8){let p=[1];for(let i=0;i<b[0];i++)p=product(p,a);return p;}
  throw Error();
 }try{return walk(parse(source));}catch{return null;}
}
export {polynomial as polynomialCoefficients};
const polyAt=(p,x)=>p.reduceRight((s,v)=>s*x+v,0);
const polyZero=(p,x)=>Math.abs(polyAt(p,x))<=32*Number.EPSILON*p.reduceRight((s,v)=>s*Math.abs(x)+Math.abs(v),0);
const unique=(xs,tol)=>xs.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>tol);
function bisect(f,lo,hi){let a=f(lo);for(let i=0;i<80;i++){const mid=lo+(hi-lo)/2,v=f(mid);if(!Number.isFinite(v))return null;if(v===0||mid===lo||mid===hi)return mid;if(Math.sign(v)===Math.sign(a)){lo=mid;a=v;}else hi=mid;}return lo+(hi-lo)/2;}
function polyRoots(p,lo,hi){
 p=trim(p.slice());if(p.length===1)return [];if(p.length===2){const x=-p[0]/p[1];return x>=lo&&x<=hi?[x]:[];}
 const critical=polyRoots(p.slice(1).map((v,i)=>v*(i+1)),lo,hi),points=unique([lo,...critical,hi],1e-13*Math.max(1,hi-lo)),roots=[];
 for(const x of points)if(polyZero(p,x))roots.push(x);
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(polyZero(p,a)||polyZero(p,b))continue;if(Math.sign(polyAt(p,a))!==Math.sign(polyAt(p,b))){const x=bisect(x=>polyAt(p,x),a,b);if(x!==null)roots.push(x);}}
 return unique(roots,1e-9*Math.max(1,hi-lo));
}
export {polyRoots as polynomialRoots,polyAt as polynomialValue,polyZero as polynomialZero};
function minimum(f,lo,hi){const r=(Math.sqrt(5)-1)/2;let a=hi-r*(hi-lo),b=lo+r*(hi-lo);for(let i=0;i<65;i++){if(Math.abs(f(a))<Math.abs(f(b))){hi=b;b=a;a=hi-r*(hi-lo);}else{lo=a;a=b;b=lo+r*(hi-lo);}}return (lo+hi)/2;}
export function findIntersections(curves,lo,hi){
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo>=hi)throw Error('Enter a finite range with From smaller than To.');
 if(hi-lo>1e6||Math.max(Math.abs(lo),Math.abs(hi))>1e9)throw Error('Use a smaller intersection range (width up to 1,000,000).');
 const from=lo,to=hi,count=1600,points=[],notes=[],polys=curves.map(c=>polynomial(c.source));
 let sampled=false;
 for(let i=0;i<curves.length;i++)for(let j=i+1;j<curves.length;j++){
  const a=curves[i],b=curves[j],name=`f${i+1} / f${j+1}`,f=x=>a.eval(x)-b.eval(x);let roots=[];
  const lo=Math.max(from,a.domain?.min??-Infinity,b.domain?.min??-Infinity),hi=Math.min(to,a.domain?.max??Infinity,b.domain?.max??Infinity),step=(hi-lo)/count;
  if(lo>hi||lo===hi&&(!inDomain(lo,a.domain)||!inDomain(lo,b.domain)))continue;
  if(lo===hi){const y=a.eval(lo),z=b.eval(lo);if(Number.isFinite(y)&&Number.isFinite(z)&&Math.abs(y-z)<=32*Number.EPSILON*Math.max(1,Math.abs(y),Math.abs(z)))points.push({x:lo,y:(y+z)/2,i,j,residual:Math.abs(y-z),method:'Shared included domain endpoint'});continue;}
  const p=polys[i]&&polys[j]?sum(polys[i],polys[j],-1):null;
  if(p){if(p.every(v=>v===0)){notes.push(name+': the polynomial expressions coincide on their shared domain within this range; intersections are not isolated.');continue;}roots=polyRoots(p,lo,hi);}
  else{
   sampled=true;const samples={ [i]:Array.from({length:count+1},(_,k)=>a.eval(k===count?hi:lo+k*step)),[j]:Array.from({length:count+1},(_,k)=>b.eval(k===count?hi:lo+k*step))};const ds=samples[i].map((v,k)=>v-samples[j][k]);let zeroRuns=0;
   for(let k=0;k<=count;k++){
   const x=k===count?hi:lo+k*step,y=ds[k];if(!Number.isFinite(y))continue;
    if((k===0||k===count)&&y!==0&&Math.abs(y)<=64*Number.EPSILON*Math.max(1,Math.abs(samples[i][k]),Math.abs(samples[j][k]))&&Math.abs(ds[k===0?1:count-1])>1e-10)roots.push(x);
    if(y===0){if(ds[k-1]===0||ds[k+1]===0){zeroRuns++;continue;}roots.push(x);}
    if(k&&Number.isFinite(ds[k-1])&&y!==0&&ds[k-1]!==0&&Math.sign(y)!==Math.sign(ds[k-1])){const r=bisect(f,x-step,x);if(r!==null)roots.push(r);}
    if(k>0&&k<count&&y!==0&&Number.isFinite(ds[k-1])&&Number.isFinite(ds[k+1])&&Math.abs(y)<Math.abs(ds[k-1])&&Math.abs(y)<Math.abs(ds[k+1])){
     const r=minimum(f,x-step,x+step),v=f(r),scale=Math.max(1,Math.abs(a.eval(r)),Math.abs(b.eval(r)));
     if(Number.isFinite(v)&&Math.abs(v)<64*Number.EPSILON*scale)roots.push(r);
    }
   }
   if(zeroRuns>1)notes.push(name+': equal values span consecutive samples. The curves may overlap on intervals; those samples are not listed as isolated intersections.');
  }
  for(const x of unique(roots,1e-8*Math.max(1,hi-lo))){
   const y=a.eval(x),other=b.eval(x),residual=Math.abs(y-other);if(!Number.isFinite(y)||!Number.isFinite(other)||residual>1e-8*Math.max(1,Math.abs(y),Math.abs(other)))continue;
   // Reject jumps/asymptotes: the residual must also get small near the candidate.
   const h=Math.max(1e-9*Math.max(1,Math.abs(x)),step*1e-4),near=[f(x-h),f(x+h)];
   if(near.every(v=>!Number.isFinite(v)||Math.abs(v)>1e-3*Math.max(1,Math.abs(y))))continue;
   points.push({x,y:(y+other)/2,i,j,residual,method:p?'Polynomial critical points + interval refinement':'Numerical sampling + refinement'});
  }
 }
 points.sort((a,b)=>a.x-b.x||a.i-b.i||a.j-b.j);
 return {points:points.slice(0,250),notes,sampled,truncated:points.length>250,lo,hi};
}
