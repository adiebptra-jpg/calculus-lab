import {greekNames,capitalGreekNames} from './greek.js';
export function validNotation(input,output){const valid=s=>/^[a-df-hj-z]$/.test(s)||Boolean(greekNames[s]||capitalGreekNames[s]);return valid(input)&&valid(output)&&input!==output;}
export function mapSymbols(source,mapping){return source.replace(/[A-Za-zΑ-Ωα-ω]+/g,token=>mapping[token]??token);}
export function toCanonical(source,input,output){return mapSymbols(source,{[input]:'x',[output]:'y'});}
export function fromCanonical(source,input,output){return mapSymbols(source,{x:input,y:output});}
