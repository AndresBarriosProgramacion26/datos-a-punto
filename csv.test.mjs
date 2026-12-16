import test from 'node:test';import assert from 'node:assert/strict';import {parseCSV,detectDelimiter,profileCSV,cleanRows,cleaningPreview,toCSV} from './csv.mjs';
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
