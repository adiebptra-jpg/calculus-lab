import {greekNames,capitalGreekNames} from './greek.js';

export function isAlgebraSymbol(name){
 const prime=name.match(/^prime([1-3])_(.+)$/);
 if(prime)return isBaseSymbol(prime[2])&&!['e','pi'].includes(prime[2]);
 return isBaseSymbol(name);
}
function isBaseSymbol(name){return /^[A-Za-z]{1,2}$/.test(name)||!!greekNames[name]||!!capitalGreekNames[name]||/^delta_[A-Za-z]$/.test(name);}

export function normalizeAlgebraSymbol(input){
 const value=input.trim().replace(/['’]/g,'′');
 const match=value.match(/^(.*?)(′{1,3})?$/);
 let base=match?.[1]??'';
 if(/^Δ[A-Za-z]$/.test(base))base='delta_'+base.slice(1);
 const symbol=match?.[2]?'prime'+match[2].length+'_'+base:base;
 if(!isAlgebraSymbol(symbol))throw Error('Use a Latin or Greek letter, two-letter name, or Δx. Prime marks may follow a symbol, such as u′.');
 return symbol;
}
