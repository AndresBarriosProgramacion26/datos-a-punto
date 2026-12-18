import {detectDelimiter,profileCSV,cleaningPreview,cellChangesPreview,cellAuditLimit,exportCellChangesCSV,exportCleanCSV,exportExclusionsCSV,exportColumnFormatCSV,exportFormat,columnProfile,columnFormatCheck,makeQualitySummary,previewPage} from './csv.mjs';
const e=id=>document.getElementById(id);
const fake='pedido;producto;cantidad\r\nP-101;"Jabón, limón";3\r\nP-102;Vela;\r\nP-101;"Jabón, limón";3\r\nP-103;"Taza\nAzul";2\r\nP-104;Libreta;5;Extra\r\n';
let raw='',name='',report=null,separator=',',revision=0,formatAudit=null;
function make(tag,value){const el=document.createElement(tag);if(value!==undefined)el.textContent=value;return el;}
function opts(){return{dropDuplicates:e('dupes').checked,dropMissing:e('missing').checked,trimValues:e('trim-values').checked};}
function visibleValue(value){
 const sample=Array.from(value.slice(0,121)).slice(0,120).join('');
 const literal=JSON.stringify(sample).replace(/ /g,'\\u00a0').replace(/ /g,'·');
 return sample.length===value.length?literal:literal+'…';
}
function update(){
 if(!report)return;
 const options=opts(),{included,removed,rows}=cleaningPreview(report,options);
 e('count').textContent=`La copia incluirá ${included} de ${report.details.length} filas.`;
 e('download').disabled=included===0;
 e('download-exclusions').disabled=removed===0;
 e('removal-summary').textContent=`Filas excluidas: ${removed}. ${removed?`Se muestran ${rows.length} de ${removed}.`:''}`.trim();
 e('removal-empty').hidden=removed>0;
 e('removal-list').hidden=!removed;
 e('removal-list').replaceChildren(...rows.map(row=>make('li',`Fila de datos ${row.position} · línea ${row.line}: ${row.reasons.join(' y ')}`)));
 const changes=included?cellChangesPreview(report,options):{count:0,entries:[]};
 e('change-summary').textContent=included?`Celdas modificadas: ${changes.count}.${changes.count?' Se muestran '+changes.entries.length+' de '+changes.count+'.':''}`:'Sin filas de datos para exportar.';
 e('download-changes').disabled=!changes.count||changes.count>cellAuditLimit;
 e('change-audit-limit').hidden=changes.count<=cellAuditLimit;
 e('change-list').hidden=!changes.count;
 e('change-list').replaceChildren(...changes.entries.map(row=>{
  const li=make('li'),where=row.position?`Fila de datos ${row.position} · línea ${row.line}`:'Encabezado';
  li.append(make('strong',`${where} · columna ${row.column}`),make('p',row.reasons.join(' y ')));
  for(const [label,value] of [['Antes',row.before],['Después',row.after]]){
   const p=make('p');p.append(make('b',label+': '),make('code',visibleValue(value)));li.append(p);
  }
  return li;
 }));
}
function renderColumn(){
 const input=e('column-number'),index=input.valueAsNumber-1,kind=e('column-format').value;
 const profile=report&&columnProfile(report,index);
 const format=profile&&columnFormatCheck(report,index,kind);
 formatAudit=format?.mismatches?{report,index,kind}:null;
 e('download-format').disabled=!formatAudit;
 const formatResult=e('format-result'),formatList=e('format-list');
 formatResult.hidden=!format;
 formatList.hidden=!format?.rows.length;
 formatResult.textContent=format?
  `No cumplen: ${format.mismatches} de ${format.checked} valores. Vacíos omitidos: ${format.empty}.${format.mismatches>format.rows.length?` Se muestran los primeros ${format.rows.length}.`:''}`:'';
 formatList.replaceChildren(...(format?.rows??[]).map(row=>make('li',`Fila de datos ${row.position} · línea ${row.line}`)));
 e('column-profile').hidden=!profile;
 if(!profile){e('column-result').textContent='Escribe un número de columna dentro del rango.';return;}
 const rawHeader=report.headers[index],header=rawHeader.trim()||'Sin encabezado';
 e('column-result').textContent=`Columna ${index+1}: ${header.slice(0,100)}${header.length>100?'…':''}. ${profile.rows} filas de ancho correcto.`;
 const metrics=[
  ['Con valor',profile.present],['Vacías',profile.empty],['Distintos literales',profile.capped?'Más de '+profile.distinct:profile.distinct],
  ['Formato numérico simple',profile.numeric],['Otros formatos',profile.other],['Enteros con ceros a la izquierda',profile.leadingZero],
 ];
 e('column-profile').replaceChildren(...metrics.map(([label,value])=>{const card=make('div');card.append(make('dt',label),make('dd',value));return card;}));
}
function clear(){report=null;formatAudit=null;e('download-format').disabled=true;e('report').hidden=e('output').hidden=true;e('error').hidden=true;}
function fail(message){clear();e('error').textContent=message;e('error').hidden=false;e('status').textContent='No se pudo analizar la tabla.';}
let pageIndex=0,activeSearch='';
function renderPreview(){
 if(!report)return;
 const {headers,details}=report;
 const {rows:samples,total,start,index,maxPage}=previewPage(report,e('preview-filter').value,pageIndex,activeSearch);
 pageIndex=index;
 const cols=headers.slice(0,12),table=e('table'),tr=make('tr');
 e('preview-note').textContent=total?`Filas ${start+1}–${start+samples.length} de ${total} coincidencias. Se muestran ${cols.length} de ${headers.length} columnas.`:
  details.length?(activeSearch?'No hay filas que coincidan con la búsqueda y el filtro.':'No hay filas con ese estado.'):'El archivo tiene encabezados, pero no filas de datos.';
 e('preview-prev').disabled=index===0;e('preview-next').disabled=index===maxPage;
 for(const h of ['Línea','Estado',...cols.map((x,i)=>x||`Columna ${i+1}`)]){const th=make('th',h);th.scope='col';tr.append(th);}table.tHead.replaceChildren(tr);
 table.tBodies[0].replaceChildren(...samples.map(r=>{const row=make('tr'),flags=[r.wrong&&'Ancho incorrecto',r.incomplete&&'Incompleta',r.duplicate&&'Duplicada'].filter(Boolean);for(const cell of [r.line,flags.join(', ')||'Sin incidencias',...cols.map((_,i)=>r.cells[i]??'')])row.append(make('td',cell));return row;}));
}
e('preview-filter').addEventListener('change',()=>{pageIndex=0;renderPreview();});
e('preview-search-form').addEventListener('submit',event=>{
 event.preventDefault();activeSearch=e('preview-search').value.trim();pageIndex=0;renderPreview();
});
e('preview-clear').addEventListener('click',()=>{
 e('preview-search').value='';activeSearch='';pageIndex=0;renderPreview();e('preview-search').focus();
});
for(const [id,delta] of [['preview-prev',-1],['preview-next',1]])e(id).addEventListener('click',()=>{
 pageIndex+=delta;renderPreview();
 if(e(id).disabled)e('preview-note').focus();
});
function render(){
 e('error').hidden=true;if(!name)return;
 try{const selected=e('delimiter').value;separator=selected==='auto'?detectDelimiter(raw):selected==='tab'?'\t':selected;report=profileCSV(raw,separator);}catch(err){fail(err.message);return;}
 const {headers,details,missing,duplicates,shape}=report;
 e('status').textContent=`${name} · Separador: ${separator==='\t'?'tabulación':separator===','?'coma':'punto y coma'}.`;
 e('stats').replaceChildren(...[[details.length,'Filas'],[missing,'Incompletas'],[duplicates,'Duplicados'],[shape,'Ancho incorrecto']].map(([n,label])=>{const d=make('div');d.append(make('strong',n),make('span',label));return d;}));
 pageIndex=0;activeSearch='';e('preview-search').value='';e('preview-filter').value='';renderPreview();
 e('column-format').value='';e('column-number').value='1';e('column-number').max=String(headers.length);e('column-range').textContent=`Elige entre 1 y ${headers.length}. Filas excluidas por ancho incorrecto: ${shape}.`;
 e('report').hidden=e('output').hidden=false;renderColumn();renderExportFormat();update();
}
e('sample').addEventListener('click',()=>{revision++;e('file').value='';e('delimiter').value='auto';e('export-delimiter').value='source';raw=fake;name='Ejemplo ficticio';render();});
e('file').addEventListener('change',async()=>{const f=e('file').files[0];if(!f)return;const run=++revision;clear();e('export-delimiter').value='source';raw='';name='';if(f.size>5*1024*1024){fail('El límite es 5 MiB. Prueba con un extracto.');return;}e('status').textContent='Leyendo el archivo…';
 try{const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(run!==revision)return;raw=text;name=f.name;render();}catch{if(run===revision)fail('No se pudo leer el archivo como UTF-8.');}
});
e('column-form').addEventListener('submit',event=>{event.preventDefault();renderColumn();});
function invalidateFormatAudit(){
 formatAudit=null;
 e('download-format').disabled=true;
 if(!e('format-result').hidden)e('format-result').textContent='Vuelve a revisar la columna para actualizar los resultados.';
 e('format-list').replaceChildren();
 e('format-list').hidden=true;
}
e('column-number').addEventListener('input',invalidateFormatAudit);
e('column-format').addEventListener('change',invalidateFormatAudit);
function choiceFormat(){return exportFormat(separator,e('export-delimiter').value);}
function renderExportFormat(){e('download').textContent='Descargar copia '+choiceFormat().extension.toUpperCase();}
e('export-delimiter').addEventListener('change',renderExportFormat);
e('delimiter').addEventListener('change',render);for(const id of ['dupes','missing','trim-values'])e(id).addEventListener('change',update);
function download(body,contentType,filename){
 const url=URL.createObjectURL(new Blob([body],{type:contentType}));
 const a=make('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
e('download').addEventListener('click',()=>{
 if(!report)return;
 const {delimiter,extension,mime}=choiceFormat(),body=exportCleanCSV(report,delimiter,opts());
 if(body)download(body,mime+';charset=utf-8','datos-a-punto-copia.'+extension);
});
e('download-summary').addEventListener('click',()=>{
 if(!report)return;
 const summary=makeQualitySummary(report,separator,opts());
 download(JSON.stringify(summary,null,2)+'\n','application/json;charset=utf-8','datos-a-punto-resumen.json');
});
e('download-exclusions').addEventListener('click',()=>{
 if(!report)return;
 const body=exportExclusionsCSV(report,opts());
 if(body)download(body,'text/csv;charset=utf-8','datos-a-punto-exclusiones.csv');
});

e('download-changes').addEventListener('click',()=>{
 if(!report)return;
 const body=exportCellChangesCSV(report,opts());
 if(body)download(body,'text/csv;charset=utf-8','datos-a-punto-celdas-modificadas.csv');
});
e('download-format').addEventListener('click',()=>{
 if(!formatAudit||formatAudit.report!==report||e('column-number').valueAsNumber-1!==formatAudit.index||e('column-format').value!==formatAudit.kind)return;
 const body=exportColumnFormatCSV(report,formatAudit.index,formatAudit.kind);
 if(body)download(body,'text/csv;charset=utf-8','datos-a-punto-discrepancias.csv');
});
