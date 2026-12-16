import test from 'node:test';
import assert from 'node:assert/strict';
import {columnProfile,profileCSV,exportCleanCSV} from '../csv.mjs';
test('cuenta por índice y mantiene literales, encabezados repetidos y filas multilínea',()=>{
 const report=profileCSV('id;id;\n001;1;A\n1; ;a\n 1 ;+1,25;á\n1;1e3;"A\nB"\n2;solo\n9;9;9;extra\n',';');
 const before=exportCleanCSV(report,';');
 assert.deepEqual(columnProfile(report,0),{rows:4,empty:0,present:4,numeric:4,other:0,leadingZero:1,distinct:3,capped:false});
 assert.deepEqual(columnProfile(report,1),{rows:4,empty:1,present:3,numeric:2,other:1,leadingZero:0,distinct:3,capped:false});
 assert.deepEqual(columnProfile(report,2),{rows:4,empty:0,present:4,numeric:0,other:4,leadingZero:0,distinct:4,capped:false});
 assert.equal(columnProfile(report,3),null);
 assert.equal(exportCleanCSV(report,';'),before);
});
test('mantiene conteos exactos y marca el límite solo cuando se supera',()=>{
 const build=n=>profileCSV('id,v\n'+Array.from({length:n},(_,i)=>i+','+(i<201?i:'')).join('\n'),',');
 const atLimit=columnProfile(build(200),1),large=columnProfile(build(100000),1);
 assert.equal(atLimit.distinct,200);assert.equal(atLimit.capped,false);
 assert.deepEqual(large,{rows:100000,empty:99799,present:201,numeric:201,other:0,leadingZero:0,distinct:200,capped:true});
});
