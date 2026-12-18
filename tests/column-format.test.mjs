import test from 'node:test';
import assert from 'node:assert/strict';
import {columnFormatCheck,profileCSV,exportCleanCSV} from '../csv.mjs';

test('expected format keeps logical rows and physical lines without copying values',()=>{
 const report=profileCSV('id;valor\n1;001\n2;"1,2"\n3; \n4;"dos\nlíneas"\n5;12;extra\n6; -99 \n7;1e3\n',';');
 const expected=exportCleanCSV(report,';');
 assert.deepEqual(columnFormatCheck(report,1,'integer'),{checked:5,empty:1,mismatches:3,rows:[{position:2,line:3},{position:4,line:5},{position:7,line:9}]});
 assert.deepEqual(columnFormatCheck(report,1,'number'),{checked:5,empty:1,mismatches:2,rows:[{position:4,line:5},{position:7,line:9}]});
 assert.equal(exportCleanCSV(report,';'),expected);
});
test('only twenty locations are retained; the count remains exact',()=>{
 const report=profileCSV('id\n'+Array.from({length:24},(_,i)=>`text${i}`).join('\n'),',');
 const result=columnFormatCheck(report,0,'integer');
 assert.equal(result.mismatches,24);
 assert.equal(result.rows.length,20);
 assert.deepEqual(result.rows.at(-1),{position:20,line:21});
 assert.equal(columnFormatCheck(report,1,'number'),null);
 assert.equal(columnFormatCheck(report,0,'constructor'),null);
});

test('validates zero-padded calendar dates without changing the source or export',()=>{
 const input=['id;fecha','1;2000-02-29','2;1900-02-29','3;2024-02-29','4;2026-04-31',
  '5; 0001-01-01 ','6;0000-01-01','7;2026-1-01','8;2026-01-01T00:00:00Z',
  '9;2026-13-01','10;2026-12-00','11;','12;2024-04-20;extra'].join('\n');
 const report=profileCSV(input,';');
 const before=exportCleanCSV(report,';');
 assert.deepEqual(columnFormatCheck(report,1,'date'),{
  checked:10,empty:1,mismatches:7,
  rows:[2,4,6,7,8,9,10].map(position=>({position,line:position+1})),
 });
 assert.equal(exportCleanCSV(report,';'),before);
});
