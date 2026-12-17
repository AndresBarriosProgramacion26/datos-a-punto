import assert from 'node:assert/strict';
import test from 'node:test';
import {makeQualitySummary,profileCSV} from './csv.mjs';

test('resumen coincide con la copia y no contiene valores, encabezados ni identidad de archivo',()=>{
 const report=profileCSV('CABECERA,n\n ZULU ,2\n ZULU ,2\nFILA,\nFILA,\nROTA\n',',');
 report.name='personal.csv';
 const result=makeQualitySummary(report,',',{dropDuplicates:true,dropMissing:true,trimValues:true});
 assert.deepEqual(result,{version:1,source:{delimiter:',',columns:2,rows:5},diagnosis:{incomplete:3,duplicate:2,incorrectWidth:1},rules:{dropDuplicates:true,dropMissing:true,trimValues:true},output:{included:1,excluded:4,reasons:{incorrectWidth:1,missing:3,duplicate:2},cellsChanged:1}});
 assert.doesNotMatch(JSON.stringify(result),/personal|CABECERA|ZULU|FILA|ROTA/);
});
test('resumen sin filas de salida distingue diagnóstico y reglas activas',()=>{
 const report=profileCSV('=cab;n\nroto\n',';');
 assert.deepEqual(makeQualitySummary(report,';').output,{included:0,excluded:1,reasons:{incorrectWidth:1,missing:0,duplicate:0},cellsChanged:0});
 assert.throws(()=>makeQualitySummary(report,'?'),/Separador/);
});
