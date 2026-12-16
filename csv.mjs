export const delimiters=[',',';','\t'];
export function parseCSV(input,delimiter){
 if(!delimiters.includes(delimiter))throw Error('Separador no válido.');
 const text=input.replace(/^\uFEFF/,'');
 const rows=[];let row=[],field='',state=0,line=1,start=1;
 const closeField=()=>{row.push(field);field='';state=0;};
 const closeRow=()=>{closeField();rows.push({cells:row,line:start});if(rows.length>100001)throw Error('Máximo 100.000 filas de datos.');row=[];start=line+1;};
 for(let i=0;i<text.length;i++){
  const c=text[i],nl=c==='\n'||c==='\r';
  if(state===1){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else state=2;}else{field+=c;if(nl){if(c==='\r'&&text[i+1]==='\n'){field+='\n';i++;}line++;}}continue;}
  if(c===delimiter){closeField();continue;}
  if(nl){closeRow();if(c==='\r'&&text[i+1]==='\n')i++;line++;continue;}
  if(state===2)throw Error(`Texto después del cierre de comillas, línea ${line}.`);
  if(c==='"'){if(field)throw Error(`Comilla inesperada, línea ${line}.`);state=1;}else field+=c;
 }
 if(state===1)throw Error(`Comillas sin cerrar, línea ${start}.`);
 if(row.length||field.length||state===2)closeRow();
 return rows;
}
export function detectDelimiter(text){
 let best=0,choice=',';
 for(const d of delimiters){try{const rows=parseCSV(text,d),n=rows[0]?.cells.length??0,sample=rows.slice(1,21);const score=n>1?(sample.filter(x=>x.cells.length===n).length+1)/(sample.length+1)*1000+n/100:0;if(score>best){best=score;choice=d;}}catch{}}
 return choice;
}
export function profileCSV(text,delimiter){
 const [head,...rows]=parseCSV(text,delimiter);
 if(!head||head.cells.every(x=>!x.trim()))throw Error('El CSV necesita una fila de encabezados.');
 const headers=head.cells,seen=new Set();let missing=0,duplicates=0,shape=0;
 const details=rows.map(({cells,line})=>{const wrong=cells.length!==headers.length,incomplete=headers.some((_,i)=>!(cells[i]??'').trim()),key=JSON.stringify(cells),duplicate=seen.has(key);seen.add(key);missing+=Number(incomplete);duplicates+=Number(duplicate);shape+=Number(wrong);return {cells,line,wrong,incomplete,duplicate};});
 return {headers,details,missing,duplicates,shape};
}
export const removalPreviewLimit=20;
function removalReasons(row,{dropDuplicates=false,dropMissing=false}={}){
 const reasons=[];
 if(row.wrong)reasons.push('Ancho incorrecto');
 if(dropMissing&&row.incomplete)reasons.push('Incompleta');
 if(dropDuplicates&&!row.wrong&&row.duplicate)reasons.push('Duplicada');
 return reasons;
}
export function cleaningPreview(report,options={}){
 const rows=[]; let removed=0;
 report.details.forEach((row,index)=>{
  const reasons=removalReasons(row,options);
  if(!reasons.length)return;
  removed++;
  if(rows.length<removalPreviewLimit)rows.push({position:index+1,line:row.line,reasons});
 });
 return {included:report.details.length-removed,removed,rows};
}
export function cleanRows(report,options={}){
 return report.details.filter(row=>!removalReasons(row,options).length).map(row=>row.cells);
}
function safeCell(s){return /^[\u0000-\u0020]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s)?"'"+s:s;}
export function toCSV(rows,delimiter,protect=true){
 if(!delimiters.includes(delimiter))throw Error('Separador no válido.');
 return rows.map(row=>row.map(x=>{const cell=protect?safeCell(String(x)):String(x);return '"'+cell.replaceAll('"','""')+'"';}).join(delimiter)).join('\r\n')+'\r\n';
}
