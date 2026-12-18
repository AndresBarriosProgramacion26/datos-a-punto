export const delimiters=[',',';','\t'];
export function exportFormat(source, choice='source'){
 const delimiter=choice==='source'?source:choice==='tab'?'\t':choice;
 if(!delimiters.includes(delimiter))throw Error('Separador no válido.');
 const tsv=delimiter==='\t',extension=tsv?'tsv':'csv';
 return {delimiter,extension,mime:tsv?'text/tab-separated-values':'text/csv'};
}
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
export function previewPage(report,status='',page=0,query=''){
 const folded=value=>value.normalize('NFC').toLocaleLowerCase('es-CO');
 const needle=folded(query.trim());
 const matches=report.details.filter(r=>{
  const isMatch=status==='issue'?r.wrong||r.incomplete||r.duplicate:
   status==='width'?r.wrong:status==='missing'?r.incomplete:status==='duplicate'?r.duplicate:true;
  return isMatch&&(!needle||r.cells.some(cell=>folded(cell).includes(needle)));
 });
 const size=50,maxPage=Math.max(0,Math.ceil(matches.length/size)-1);
 const index=Math.max(0,Math.min(maxPage,Number.isInteger(page)?page:0));
 const start=index*size;
 return {rows:matches.slice(start,start+size),total:matches.length,start,index,maxPage};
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
export function exportExclusionsCSV(report,options={}){
 const rows=[];
 report.details.forEach((row,index)=>{
  const reasons=removalReasons(row,options);
  if(reasons.length)rows.push([index+1,row.line,reasons.join('; ')]);
 });
 return rows.length ? toCSV([['Fila de datos','Línea original','Motivos'],...rows],',') : '';
}
export function cleanRows(report,options={}){
 return report.details.filter(row=>!removalReasons(row,options).length).map(row=>row.cells);
}
function safeCell(s){return /^[\u0000-\u0020]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s)?"'"+s:s;}
export const cellPreviewLimit=20;
export const cellAuditLimit=50000;
function exportCell(value,trim,protect=true){
 const clean=trim?value.trim():value;
 const final=protect?safeCell(clean):clean;
 return {final,trimmed:clean!==value,protected:final!==clean};
}
function* cellChanges(report, options) {
 function* inspect(cells, position, line, trim) {
  for (const [index,before] of cells.entries()) {
   const {final,trimmed,protected:escaped}=exportCell(before,trim);
   if(final!==before)yield {
    position,line,column:index+1,header:report.headers[index],before,after:final,
    reasons:[trimmed&&'Espacios exteriores',escaped&&'Protección de fórmula'].filter(Boolean)
   };
  }
 }
 if(!report.details.some(row=>!removalReasons(row,options).length))return;
 yield* inspect(report.headers,0,1,false);
 for(const [index,row] of report.details.entries()){
  if(!removalReasons(row,options).length)yield* inspect(row.cells,index+1,row.line,options.trimValues===true);
 }
}
export function cellChangesPreview(report,options={}){
 let count=0;const entries=[];
 for(const entry of cellChanges(report,options)){
  count++;
  if(entries.length<cellPreviewLimit)entries.push(entry);
 }
 return {count,entries};
}
export function exportCellChangesCSV(report,options={}){
 const rows=[];
 for(const {position,line,column,reasons} of cellChanges(report,options)){
  if(rows.length>=cellAuditLimit)return '';
  rows.push([position||'Encabezado',line,column,reasons.join('; ')]);
 }
 return rows.length?toCSV([['Fila de datos','Línea original','Columna','Motivos'],...rows],','):'';
}
export function exportCleanCSV(report,delimiter,options={}){
 const rows=cleanRows(report,options);
 if(!rows.length)return '';
 return toCSV([report.headers,...rows],delimiter,true,options.trimValues===true);
}
export function toCSV(rows,delimiter,protect=true,trimValues=false){
 if(!delimiters.includes(delimiter))throw Error('Separador no válido.');
 return rows.map((row,index)=>row.map(x=>{const {final:cell}=exportCell(String(x),trimValues&&index>0,protect);return '"'+cell.replaceAll('"','""')+'"';}).join(delimiter)).join('\r\n')+'\r\n';
}

export const distinctLimit=200;
export function columnProfile(report,index){
 if(!Number.isInteger(index)||index<0||index>=report.headers.length)return null;
 let rows=0,empty=0,numeric=0,leadingZero=0,capped=false;
 const distinct=new Set();
 for(const row of report.details){
  if(row.wrong)continue;
  rows++;
  const literal=row.cells[index],trimmed=literal.trim();
  if(!trimmed){empty++;continue;}
  if(/^[+-]?\d+(?:[.,]\d+)?$/.test(trimmed))numeric++;
  if(/^[+-]?0\d+$/.test(trimmed))leadingZero++;
  if(!capped&&!distinct.has(literal)){
   if(distinct.size===distinctLimit)capped=true;else distinct.add(literal);
  }
 }
 return {rows,empty,present:rows-empty,numeric,other:rows-empty-numeric,leadingZero,distinct:distinct.size,capped};
}

function isIsoDate(value){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 if(!match)return false;
 const [year,month,day]=match.slice(1).map(Number);
 if(year===0||month<1||month>12||day<1)return false;
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 return day<=days[month-1];
}
const expectedFormats={
 integer:value=>/^[+-]?\d+$/.test(value),
 number:value=>/^[+-]?\d+(?:[.,]\d+)?$/.test(value),
 date:isIsoDate,
};
function scanColumnFormat(report,index,format,onMismatch){
 if(!Number.isInteger(index)||index<0||index>=report.headers.length||!Object.hasOwn(expectedFormats,format))return null;
 const matches=expectedFormats[format];
 let checked=0,empty=0,mismatches=0;
 report.details.forEach((row,indexInTable)=>{
  if(row.wrong)return;
  const value=row.cells[index].trim();
  if(!value){empty++;return;}
  checked++;
  if(matches(value))return;
  mismatches++;
  onMismatch(indexInTable+1,row.line);
 });
 return {checked,empty,mismatches};
}

export function columnFormatCheck(report,index,format){
 const rows=[];
 const totals=scanColumnFormat(report,index,format,(position,line)=>{
  if(rows.length<removalPreviewLimit)rows.push({position,line});
 });
 return totals?{...totals,rows}:null;
}

const formatLabels={integer:'Entero',number:'Número simple',date:'Fecha ISO (AAAA-MM-DD)'};
export function exportColumnFormatCSV(report,index,format){
 const parts=[],batch=[['Fila de datos','Línea original','Columna','Formato esperado']];
 const results=scanColumnFormat(report,index,format,(position,line)=>{
  batch.push([position,line,index+1,formatLabels[format]]);
  if(batch.length===512)parts.push(toCSV(batch.splice(0),','));
 });
 if(!results?.mismatches)return '';
 if(batch.length)parts.push(toCSV(batch,','));
 return parts.join('');
}

export function makeQualitySummary(report,delimiter,options={}){
 if(!delimiters.includes(delimiter))throw Error('Separador no válido.');
 const rules={dropDuplicates:options.dropDuplicates===true,dropMissing:options.dropMissing===true,trimValues:options.trimValues===true};
 const reasons={incorrectWidth:0,missing:0,duplicate:0};
 let excluded=0;
 for(const row of report.details){
  const applied=removalReasons(row,rules);
  if(applied.length)excluded++;
  reasons.incorrectWidth+=Number(row.wrong);
  reasons.missing+=Number(rules.dropMissing&&row.incomplete);
  reasons.duplicate+=Number(rules.dropDuplicates&&!row.wrong&&row.duplicate);
 }
 const included=report.details.length-excluded;
 return {
  version:1,
  source:{delimiter,columns:report.headers.length,rows:report.details.length},
  diagnosis:{incomplete:report.missing,duplicate:report.duplicates,incorrectWidth:report.shape},
  rules,
  output:{included,excluded,reasons,cellsChanged:included?cellChangesPreview(report,rules).count:0}
 };
}
