import {previewPage,exportExclusionsCSV} from './csv.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {parseCSV,detectDelimiter,profileCSV,cleanRows,cleaningPreview,cellChangesPreview,exportCleanCSV,exportFormat,toCSV} from './csv.mjs';
test('BOM, CRLF, comillas y salto en campo',()=>{const s='\uFEFFid;nombre\r\n1;"A; ""B""\nC"\r\n';assert.equal(detectDelimiter(s),';');assert.deepEqual(parseCSV(s,';')[1],{line:2,cells:['1','A; "B"\nC']});});
test('tabulación y campo vacío final',()=>{const s='a\tb\n1\t';assert.equal(detectDelimiter(s),'\t');assert.deepEqual(parseCSV(s,'\t')[1].cells,['1','']);});
test('rechaza las comillas mal formadas',()=>{assert.throws(()=>parseCSV('a,b\n1,"b',','),/sin cerrar/);assert.throws(()=>parseCSV('a,b\n1,"b"extra',','),/después/);});
test('limpia sólo lo seleccionado, sin exportar ancho incorrecto',()=>{const r=profileCSV('id,p\n1,A\n1,A\n2,\n3,B,x',',');assert.deepEqual([r.missing,r.duplicates,r.shape],[1,1,1]);assert.equal(cleanRows(r).length,3);assert.deepEqual(cleanRows(r,{dropMissing:true,dropDuplicates:true}),[['1','A']]);});
test('escapa comillas y protege frente a fórmulas',()=>{const rows=[['a;','azúl'],['=1+1','  @SUM(A1)']];assert.deepEqual(parseCSV(toCSV(rows,';',false),';').map(r=>r.cells),rows);assert.deepEqual(parseCSV(toCSV(rows,';'),';')[1].cells,["'=1+1","'  @SUM(A1)"]);});
test('vista previa coincide con exportación y distingue fila lógica de línea física',()=>{
 const r=profileCSV('id,p\n1,"A\nB"\n2,\n2,\n3,B,x\n1,"A\nB"',',');
 assert.deepEqual(cleaningPreview(r).rows,[{position:4,line:6,reasons:['Ancho incorrecto']}]);
 const opts={dropDuplicates:true,dropMissing:true};
 const preview=cleaningPreview(r,opts);
 assert.deepEqual(preview.rows,[
  {position:2,line:4,reasons:['Incompleta']},
  {position:3,line:5,reasons:['Incompleta','Duplicada']},
  {position:4,line:6,reasons:['Ancho incorrecto']},
  {position:5,line:7,reasons:['Duplicada']}
 ]);
 assert.equal(preview.included,cleanRows(r,opts).length);
 assert.deepEqual(cleanRows(r,opts),[['1','A\nB']]);
 assert.deepEqual(cleanRows(r,{dropDuplicates:true}),[['1','A\nB'],['2','']]);
});
test('limita detalle de exclusiones a 20 sin truncar el conteo',()=>{
 const r=profileCSV('id,p\n'+Array.from({length:30},(_,i)=>`${i},`).join('\n'),',');
 const p=cleaningPreview(r,{dropMissing:true});
 assert.equal(p.removed,30);assert.equal(p.included,0);assert.equal(p.rows.length,20);
});
test('audita las celdas exportadas con el mismo recorte y protección de la descarga',()=>{
 const input='@id, nombre \n1,"A\nB"\n2,  =1  \n2,  =1  \n3,   \n4,=2,x';
 const report=profileCSV(input,',');
 const opts={dropDuplicates:true,dropMissing:true,trimValues:true};
 const preview=cellChangesPreview(report,opts);
 assert.equal(preview.count,2);
 assert.deepEqual(preview.entries.map(x=>[x.position,x.line,x.column,x.before,x.after,x.reasons]),[
  [0,1,1,'@id',"'@id",['Protección de fórmula']],
  [2,4,2,'  =1  ',"'=1",['Espacios exteriores','Protección de fórmula']]
 ]);
 const csv=exportCleanCSV(report,',',opts);
 assert.deepEqual(parseCSV(csv,',').map(x=>x.cells),[["'@id",' nombre '],['1','A\nB'],['2',"'=1"]]);
 assert.equal(report.details[1].cells[1],'  =1  ');
 assert.equal(cellChangesPreview(report,{dropDuplicates:true,dropMissing:true}).entries[1].after,"'  =1  ");
});
test('limita la vista de celdas sin truncar las transformaciones',()=>{
 const report=profileCSV('id,p\n'+Array.from({length:26},(_,i)=>i+', valor ').join('\n'),',');
 const opts={trimValues:true};
 const preview=cellChangesPreview(report,opts);
 assert.equal(preview.count,26);assert.equal(preview.entries.length,20);
 assert.equal(parseCSV(exportCleanCSV(report,',',opts),',').at(-1).cells[1],'valor');
 assert.equal(exportCleanCSV(profileCSV('a,b\n1,',','),',',{dropMissing:true}),'');
});

test('elige formato de salida independiente de la entrada',()=>{
 assert.deepEqual(exportFormat(';'),{delimiter:';',extension:'csv',mime:'text/csv'});
 assert.deepEqual(exportFormat('\t'),{delimiter:'\t',extension:'tsv',mime:'text/tab-separated-values'});
 assert.equal(exportFormat('\t',',').extension,'csv');
 assert.throws(()=>exportFormat(',','|'),/Separador no válido/);
 const report=profileCSV('id;dato\n1;"A; B\nC"\n2;=texto\n3;X;extra',';');
 const format=exportFormat(';','tab');
 const copy=exportCleanCSV(report,format.delimiter);
 assert.deepEqual(parseCSV(copy,'\t').map(row=>row.cells),[['id','dato'],['1','A; B\nC'],['2',"'=texto"]]);
 assert.equal(report.details.length,3);
});

test('filtra antes de paginar, preserva la línea física y acota páginas',()=>{
 const body=Array.from({length:51},(_,i)=>`${i},V${i}`).join('\n');
 const report=profileCSV('id,valor\n'+body+'\n51,"A\nB"\n52,\n53,C,extra\n0,V0\n',',');
 assert.equal(previewPage(report).rows.length,50);
 assert.equal(previewPage(report,'',5).index,1);
 assert.deepEqual(previewPage(report,'issue').rows.map(r=>r.line),[55,56,57]);
 assert.deepEqual(previewPage(report,'duplicate',-1).rows.map(r=>r.line),[57]);
 assert.deepEqual(previewPage(profileCSV('id,valor\n1,A\n',','),'issue').rows,[]);
 assert.equal(previewPage(report,'width').rows[0].line,56);
});

test('exports all excluded locations and applicable reasons without input values',()=>{
 const text='id,dato\nuno,"primero\nsegundo"\ndos,\ndos,\nmás,filas,anchas\n'+Array.from({length:22},(_,i)=>'privado'+i+',').join('\n');
 const report=profileCSV(text,','), opts={dropMissing:true,dropDuplicates:true};
 const data=exportExclusionsCSV(report,opts);
 const lines=data.trimEnd().split('\r\n');
 assert.equal(lines.length,26);
 assert.equal(lines[1],'"2","4","Incompleta"');
 assert.equal(lines[2],'"3","5","Incompleta; Duplicada"');
 assert.equal(lines[3],'"4","6","Ancho incorrecto"');
 assert.equal(lines.at(-1),'"26","28","Incompleta"');
 assert.doesNotMatch(data,/privado|primero|segundo|anchas/);
 assert.equal(exportExclusionsCSV(profileCSV('id,dato\nA,B',','),{}),'');
});
