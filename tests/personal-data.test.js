import test from 'node:test';
import assert from 'node:assert/strict';
import {createPersonalStore,PERSONAL_KEY,NOTE_LIMIT,BACKUP_LIMIT} from '../js/personal-data.js';
const memory=()=>{const values=new Map([['unrelated','keep']]);return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};
test('favourites and multiline text round-trip without reference or unrelated storage writes',()=>{
 const storage=memory(),store=createPersonalStore([1,10],storage),note='Privat\n</textarea><img src=x onerror=alert(1)>';
 store.set(10,{favourite:true,note});assert.deepEqual(createPersonalStore([1,10],storage).get(10),{favourite:true,note});
 assert.equal(storage.values.get('unrelated'),'keep');assert.deepEqual([...storage.values.keys()].sort(),[PERSONAL_KEY,'unrelated'].sort());
 const backup=store.export();store.clear();assert.deepEqual(store.get(10),{favourite:false,note:''});assert.equal(storage.values.get('unrelated'),'keep');store.import(backup);assert.equal(store.get(10).note,note);
});
test('invalid IDs, note lengths, schema and imports cannot change existing data',()=>{
 const storage=memory(),store=createPersonalStore([1,10],storage);store.set(1,{favourite:true});
 for(const id of [0,-1,99,'1',1.5,NaN])assert.throws(()=>store.set(id,{note:'bad'}));
 assert.throws(()=>store.set(1,{note:'x'.repeat(NOTE_LIMIT+1)}));assert.throws(()=>store.set(1,{favourite:'true'}));store.set(1,{note:'x'.repeat(NOTE_LIMIT)});
 const before=store.export();
 for(const bad of ['{',JSON.stringify({version:2,sites:{}}),JSON.stringify({version:1,sites:{1:{favourite:true,note:4}}}),JSON.stringify({version:1,sites:[]}),JSON.stringify({version:1,sites:{1:{favourite:false,note:'x'.repeat(NOTE_LIMIT+1)}}}),'x'.repeat(BACKUP_LIMIT+1)]){assert.throws(()=>store.import(bad));assert.equal(store.export(),before);}
 store.import(JSON.stringify({version:1,sites:{10:{favourite:true,note:'ok'},99:{favourite:true,note:'ignored'},'01':{favourite:true,note:'ignored'},'__proto__':{favourite:true,note:'ignored'}}}));
 assert.deepEqual(Object.keys(JSON.parse(store.export()).sites),['10']);
});
test('malformed or future stored data remains untouched until explicit replacement or clear',()=>{
 for(const raw of ['{','{"version":9,"sites":{}}','{"version":1,"sites":{"1":{"favourite":true,"note":2}}}']){
  const storage=memory();storage.values.set(PERSONAL_KEY,raw);const store=createPersonalStore([1],storage);assert(store.warning);assert.equal(storage.values.get(PERSONAL_KEY),raw);assert.throws(()=>store.set(1,{note:'hello'}));assert.equal(storage.values.get(PERSONAL_KEY),raw);
  store.clear();assert.equal(storage.values.has(PERSONAL_KEY),false);store.set(1,{note:'hello'});assert.equal(store.get(1).note,'hello');
 }
});
test('storage denied, read failure, quota and deletion failures are visible and contained',()=>{
 const ephemeral=createPersonalStore([1],null);ephemeral.set(1,{note:'session'});assert.equal(ephemeral.get(1).note,'session');assert(ephemeral.warning.includes('Neuladen'));
 const quota={getItem:()=>null,setItem(){throw new Error('quota');},removeItem(){throw new Error('denied');}};
 const store=createPersonalStore([1],quota);store.set(1,{favourite:true});assert.equal(store.get(1).favourite,true);assert(store.warning.includes('fehlgeschlagen'));assert.equal(store.clear(),false);assert.equal(store.get(1).favourite,true);
 const unreadable=createPersonalStore([1],{getItem(){throw new Error('denied');}});assert(unreadable.warning);assert.throws(()=>unreadable.set(1,{note:'x'}));
});
test('maximum-length notes for every current site produce a re-importable backup',()=>{
 const ids=Array.from({length:29},(_,i)=>i+1),store=createPersonalStore(ids,null);
 for(const id of ids)store.set(id,{note:'\u0001'.repeat(NOTE_LIMIT),favourite:true});
 const backup=store.export();assert(backup.length<BACKUP_LIMIT);const restored=createPersonalStore(ids,null);restored.import(backup);assert.equal(restored.export(),backup);
 restored.set(1,{favourite:false});assert.equal(restored.get(1).note.length,NOTE_LIMIT);restored.set(1,{note:''});assert(!Object.hasOwn(JSON.parse(restored.export()).sites,'1'));
});
