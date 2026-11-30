export function parseDomain(entry={}) {
 const read=(value,fallback)=>{if(value==null||String(value).trim()==='')return fallback;const n=Number(value);if(!Number.isFinite(n)||Math.abs(n)>1e9)throw Error('Domain bounds must be finite numbers between −1 billion and 1 billion.');return n;};
 const min=read(entry.min,-Infinity),max=read(entry.max,Infinity);
 if(min>=max)throw Error('Domain X min must be smaller than X max.');
 return {min,max,includeMin:entry.includeMin!==false,includeMax:entry.includeMax!==false};
}
export const inDomain=(x,d)=>!d||(x>d.min||x===d.min&&d.includeMin)&&(x<d.max||x===d.max&&d.includeMax);
export function restrictCurve(model,domain){return {source:model.formula.source,model,domain,rawEval:x=>model.formula.eval(x),eval:x=>inDomain(x,domain)?model.formula.eval(x):NaN};}
