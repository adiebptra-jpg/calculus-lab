// Exact rational arithmetic keeps every row operation reproducible.
const abs=n=>n<0n?-n:n;
function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b];}return a||1n;}
function q(n,d=1n){if(!d)throw Error('A fraction cannot have a zero denominator.');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};}
const add=(a,b)=>q(a.n*b.d+b.n*a.d,a.d*b.d),neg=a=>q(-a.n,a.d),sub=(a,b)=>add(a,neg(b)),mul=(a,b)=>q(a.n*b.n,a.d*b.d),div=(a,b)=>q(a.n*b.d,a.d*b.n);
const one=()=>q(1n),zero=()=>q(0n),text=a=>a.d===1n?String(a.n):`${a.n}/${a.d}`;
function decimal(s){
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s))throw Error('Use numbers, decimals or fractions such as -3/4.');
 const [base,exp='0']=s.toLowerCase().split('e'),places=(base.split('.')[1]||'').length-Number(exp);
 if(Math.abs(places)>30||base.length>24)throw Error('Use values with at most 24 digits and exponents between -30 and 30.');
 const n=BigInt(base.replace('.',''));return places>=0?q(n,10n**BigInt(places)):q(n*10n**BigInt(-places));
}
function value(s){s=String(s).trim().replaceAll('−','-');if(!s)throw Error('Fill every matrix cell.');if(s.length>60)throw Error('That matrix entry is too long.');const parts=s.split('/');if(parts.length>2)throw Error('Use one fraction per cell, such as 2/3.');return parts.length===2?div(decimal(parts[0].trim()),decimal(parts[1].trim())):decimal(s);}
function read(raw,name){if(!Array.isArray(raw)||raw.length<1||raw.length>8||!raw[0]?.length||raw[0].length>8||raw.some(r=>r.length!==raw[0].length))throw Error('Choose between 1 and 8 rows and columns.');return raw.map((row,i)=>row.map((x,j)=>{try{return value(x);}catch(e){throw Error(`${name}, row ${i+1}, column ${j+1}: ${e.message}`);}}));}
const serial=m=>m.map(r=>r.map(text)),copy=m=>m.map(r=>r.slice());
export const matrixOperations={add:'A + B',subtract:'A − B',multiply:'A × B',transpose:'Transpose A',determinant:'Determinant A',inverse:'Inverse A',ref:'Row echelon form (REF)',rref:'Reduced row echelon form (RREF)'};
export function matrixName(index){let name='';for(let n=index+1;n>0;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name;return name;}
export function multiplyMatrices(rawMatrices){
 if(!Array.isArray(rawMatrices)||rawMatrices.length<2)throw Error('Enter at least two matrices to multiply.');
 const matrices=rawMatrices.map((raw,i)=>read(raw,matrixName(i))),names=matrices.map((_,i)=>matrixName(i)),steps=[];
 for(let i=1;i<matrices.length;i++)if(matrices[i-1][0].length!==matrices[i].length)throw Error(`${names[i-1]} has ${matrices[i-1][0].length} columns but ${names[i]} has ${matrices[i].length} rows. These dimensions must match for ${names[i-1]} × ${names[i]}.`);
 for(let i=0;i<matrices.length;i++)steps.push({title:'Start with '+names[i],detail:`${matrices[i].length} rows × ${matrices[i][0].length} columns. All arithmetic uses exact fractions.`,matrix:serial(matrices[i])});
 let product=matrices[0];
 for(let stage=1;stage<matrices.length;stage++){
  const b=matrices[stage],rows=product.length,cols=product[0].length,width=b[0].length,label=names.slice(0,stage+1).join(' × '),previous=stage===1?names[0]:'the previous product ('+names.slice(0,stage).join(' × ')+')';
  steps.push({title:'Multiply '+label,detail:`Multiply ${previous} by ${names[stage]} on the right: (${rows} × ${cols}) × (${b.length} × ${width}) gives ${rows} × ${width}.`});
  const result=Array.from({length:rows},()=>Array.from({length:width},zero));
  for(let i=0;i<rows;i++){
   const explanations=[];
   for(let j=0;j<width;j++){
    result[i][j]=product[i].reduce((sum,v,k)=>add(sum,mul(v,b[k][j])),zero());
    explanations.push(`p${i+1},${j+1} = ${product[i].map((v,k)=>`(${text(v)}) × (${text(b[k][j])})`).join(' + ')} = ${text(result[i][j])}`);
   }
   steps.push({title:`${label} · row ${i+1}`,detail:explanations.join('\n')});
  }
  product=result;steps.push({title:'Result of '+label,detail:`${rows} rows × ${width} columns.`,matrix:serial(product)});
 }
 return {title:names.join(' × '),matrix:serial(product),steps,note:`Multiplied from left to right in the displayed order. Each stage uses a row of the previous product dotted with a column of the next matrix. The final result is ${product.length} × ${product[0].length}.`};
}
export function calculateMatrix(operation,rawA,rawB){
 if(!matrixOperations[operation])throw Error('Choose a matrix operation.');
 if(operation==='multiply')return multiplyMatrices([rawA,rawB]);
 const a=read(rawA,'A'),rows=a.length,cols=a[0].length,steps=[];
 const step=(title,detail,matrix,split=0)=>steps.push({title,detail,matrix:matrix?serial(matrix):null,split});
 step('Start with A',`${rows} rows × ${cols} columns. All arithmetic below uses exact fractions.`,a);
 if(['add','subtract'].includes(operation)){
  const b=read(rawB,'B');step('Start with B',`${b.length} rows × ${b[0].length} columns.`,b);
  if(rows!==b.length||cols!==b[0].length)throw Error('Addition and subtraction require A and B to have the same dimensions.');
  const width=cols,result=Array.from({length:rows},()=>Array.from({length:width},zero));
  for(let i=0;i<rows;i++){
   const explanations=[];
   for(let j=0;j<width;j++){
    result[i][j]=(operation==='add'?add:sub)(a[i][j],b[i][j]);explanations.push(`c${i+1},${j+1} = (${text(a[i][j])}) ${operation==='add'?'+':'−'} (${text(b[i][j])}) = ${text(result[i][j])}`);
   }
   step(`Calculate row ${i+1}`,explanations.join('\n'));
  }
  return {title:matrixOperations[operation],matrix:serial(result),steps,note:'Combine entries in the same row and column.'};
 }
 if(operation==='transpose'){const result=Array.from({length:cols},(_,j)=>a.map(r=>r[j]));step('Exchange rows and columns','Entry aᵢⱼ moves to position aⱼᵢ.',result);return {title:'Aᵀ',matrix:serial(result),steps,note:`A ${rows} × ${cols} matrix becomes ${cols} × ${rows}.`};}
 if(['inverse','determinant'].includes(operation)&&rows!==cols)throw Error('Determinants and inverses require a square matrix.');
 const inverse=operation==='inverse',reduced=inverse||operation==='rref';
 const m=inverse?a.map((r,i)=>[...r,...Array.from({length:rows},(_,j)=>q(i===j?1n:0n))]):copy(a);
 if(inverse)step('Augment with the identity','Apply every row operation to both sides of [A | I].',m,cols);
 let pivotRow=0,swaps=0;
 for(let col=0;col<cols&&pivotRow<rows;col++){
  let p=pivotRow;while(p<rows&&m[p][col].n===0n)p++;
  if(p===rows)continue;
  if(p!==pivotRow){[m[p],m[pivotRow]]=[m[pivotRow],m[p]];swaps++;step(`R${pivotRow+1} ↔ R${p+1}`,operation==='determinant'?'Swapping two rows reverses the determinant’s sign.':'Move a nonzero pivot into this row.',m,inverse?cols:0);}
  const pivot=m[pivotRow][col];
  if(reduced&&text(pivot)!=='1'){m[pivotRow]=m[pivotRow].map(v=>div(v,pivot));step(`R${pivotRow+1} ← R${pivotRow+1} ÷ (${text(pivot)})`,'Make the pivot equal to 1.',m,inverse?cols:0);}
  for(let row=reduced?0:pivotRow+1;row<rows;row++){
   if(row===pivotRow||m[row][col].n===0n)continue;
   const factor=div(m[row][col],m[pivotRow][col]);m[row]=m[row].map((v,k)=>sub(v,mul(factor,m[pivotRow][k])));
   step(`R${row+1} ← R${row+1} − (${text(factor)})R${pivotRow+1}`,operation==='determinant'?'Adding a multiple of another row preserves the determinant.':`Eliminate the entry in column ${col+1}.`,m,inverse?cols:0);
  }
  pivotRow++;
 }
 if(operation==='determinant'){
  const result=m.reduce((prod,row,i)=>mul(prod,row[i]),q(swaps%2?-1n:1n));
  step('Multiply the diagonal and account for swaps',`det(A) = (−1)^${swaps} × ${m.map((r,i)=>`(${text(r[i])})`).join(' × ')} = ${text(result)}`);
  return {title:'det(A)',scalar:text(result),steps,note:result.n===0n?'The determinant is zero, so A is singular.':`${swaps} row swap${swaps===1?'':'s'} accounted for. No rows were scaled during elimination.`};
 }
 if(inverse&&pivotRow<rows)return {title:'No inverse',steps,note:'A is singular. Its left block cannot reduce to the identity.',singular:true};
 if(inverse){step('Read the right block','The left block is I, so the right block is A⁻¹.',m,cols);return {title:'A⁻¹',matrix:serial(m.map(r=>r.slice(cols))),steps,note:'The same operations transformed [A | I] into [I | A⁻¹].'};}
 return {title:operation==='rref'?'RREF(A)':'REF(A)',matrix:serial(m),steps,note:`Rank(A) = ${pivotRow}, the number of pivot rows. ${reduced?'Each pivot is 1, with zeros above and below.':'Entries below each pivot are zero.'}`};
}
