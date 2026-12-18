import assert from 'node:assert/strict';
import {test} from 'node:test';
import {profileCSV,previewPage,exportCleanCSV} from '../csv.mjs';

test('matches literal text across columns while intersecting the status filter',()=>{
 const cols=Array.from({length:13},(_,i)=>'Col '+(i+1));
 const row=(id,value)=>[id,...Array(11).fill('normal'),value].join(',');
 const report=profileCSV([cols.join(','),row('1','Jabón [azul]'),row('2','Azul'),row('2','Azul')].join('\n'),',');
 const before=exportCleanCSV(report,',',{});
 assert.equal(previewPage(report,'',0,'  JABO\u0301N [AZUL]  ').total,1);
 assert.equal(previewPage(report,'',0,'JABON').total,0);
 assert.equal(previewPage(report,'duplicate',0,'jabón').total,0);
 assert.equal(previewPage(report,'duplicate',0,'AZUL').total,1);
 assert.equal(previewPage(report,'',0,'Col 13').total,0);
 assert.equal(exportCleanCSV(report,',',{}),before);
});

test('paginates search results and keeps original row locations',()=>{
 const report=profileCSV('id,nombre\n'+Array.from({length:110},(_,i)=>i+','+(i%2?'match':'otro')).join('\n'),',');
 const first=previewPage(report,'',0,'match'), last=previewPage(report,'',20,'match');
 assert.equal(first.total,55);
 assert.equal(first.rows.length,50);
 assert.equal(last.index,1);
 assert.equal(last.rows.length,5);
 assert.equal(last.rows[0].line,103);
});
