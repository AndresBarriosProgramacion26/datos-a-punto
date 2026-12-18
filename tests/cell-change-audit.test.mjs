import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cellChangesPreview, exportCellChangesCSV, parseCSV, profileCSV} from '../csv.mjs';
test('audit lists all changed coordinates and fixed reasons without values',()=>{
 const report=profileCSV('@enc,valor\r\n"línea\nmultilínea","  =muestra  "\r\n2,\r\nextra,=tercera,ancho\r\n'+Array.from({length:23},(_,i)=>id(i)+'," x "\r\n').join(''),',');
 function id(i){return 'ref'+i;}
 const options={trimValues:true,dropMissing:true};
 const data=parseCSV(exportCellChangesCSV(report,options),',');
 assert.equal(data.length,26);
 const rows=data.map(x=>x.cells??x);
 assert.deepEqual(rows[1],['Encabezado','1','1','Protección de fórmula']);
 assert.deepEqual(rows[2],['1','2','2','Espacios exteriores; Protección de fórmula']);
 assert.deepEqual(rows[3],['4','6','2','Espacios exteriores']);
 assert.equal(cellChangesPreview(report,options).entries.length,20);
 assert.equal(cellChangesPreview(report,options).count,25);
 assert.ok(!exportCellChangesCSV(report,options).includes('muestra'));
});
test('empty and oversized audit return no partial file',()=>{
 assert.equal(exportCellChangesCSV(profileCSV('@h,v\nx,\n',','),{dropMissing:true}),'');
 assert.equal(exportCellChangesCSV(profileCSV('a,b\nx,y\n',','),{}),'');
 const large=profileCSV('a,b\n'+' x , y \n'.repeat(25001),',');
 assert.equal(exportCellChangesCSV(large,{trimValues:true}),'');
});
