import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEditor} from '../../studio/local/editor.mjs';
import {withSilentCuts} from '../../studio/writing.mjs';
import {fileURLToPath} from 'node:url';

test('대본 연구실 · 화자와 대사 ID, 무음 컷, 첫 출격 구분과 편집 제한',async()=>{
 const editor=createEditor(fileURLToPath(new URL('../../',import.meta.url)));
 const draft=await editor.read('revision'),guide=await editor.read('voices');
 const rows=withSilentCuts(draft);
 assert.deepEqual(rows.map(row=>row.key).sort(),Object.keys(draft.original).sort());
 assert.equal(rows[rows.findIndex(r=>r.key==='11_shoes')+1].key,'11_loss');
 assert.ok(draft.before['06_ask']&&!draft.before['01_realm']);
 assert.deepEqual(rows.filter(row=>row.type==='silent').map(row=>row.key),['08_walk','09_duel','11_shoes','13_record']);
 assert.equal(rows.find(row=>row.key==='01_instinct').group,'첫 출격 12');
 for(const {speaker} of Object.values(draft.original))if(speaker!=='off')assert.ok(draft.voices[speaker],speaker);
 for(const key of Object.keys(draft.notes))assert.ok(draft.original[key]);
 for(const doc of [draft,guide])assert.deepEqual((await editor.validate(doc.id,doc.revision,doc.values)).changes,[]);
 await assert.rejects(editor.validate('voices',guide.revision,{'child.name':'이름 변경'}),/등록되지/);
 await assert.rejects(editor.validate('revision',draft.revision,{'09_duel':'무음 해제'}),/등록되지/);
});

test('발테르 선창·제창과 두 시기의 지도 순서',async()=>{
 const editor=createEditor(fileURLToPath(new URL('../../',import.meta.url)));
 const draft=await editor.read('revision'),keys=withSilentCuts(draft).map(row=>row.key);
 for(const pair of [['01_lead','01_chorus'],['01_realm','01_watch'],['01_watch','01_map'],['11_years','11_pin'],['11_keep','11_lib']]){
  assert.ok(keys.includes(pair[0]));
  assert.equal(keys[keys.indexOf(pair[0])+1],pair[1]);
 }
 assert.equal(draft.original['01_lead'].speaker,'emperor');
 assert.equal(draft.original['01_chorus'].speaker,'legions');
});
