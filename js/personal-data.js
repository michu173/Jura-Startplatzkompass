/** Device-local user content only. Never writes reference data or other storage keys. */
export const PERSONAL_KEY='jura-startplatzkompass:personal:v1';
export const NOTE_LIMIT=4000;
export const BACKUP_LIMIT=1000000;
const empty=()=>({version:1,sites:{}});
function decode(value,ids){
 if(!value||value.version!==1||!value.sites||typeof value.sites!=='object'||Array.isArray(value.sites))throw new Error('Unbekanntes oder beschädigtes Sicherungsformat.');
 const result=empty();
 for(const [id,entry] of Object.entries(value.sites)){
  if(!/^[1-9]\d*$/.test(id)||!ids.has(Number(id)))continue;
  if(!entry||typeof entry!=='object'||Array.isArray(entry)||typeof entry.favourite!=='boolean'||typeof entry.note!=='string'||entry.note.length>NOTE_LIMIT)throw new Error('Ungültiger Eintrag oder zu lange Notiz.');
  if(entry.favourite||entry.note)result.sites[id]={favourite:entry.favourite,note:entry.note};
 }
 return result;
}
export function createPersonalStore(validIds,providedStorage){
 const ids=new Set(validIds);let storage,data=empty(),blocked=false,warning='';
 try{storage=providedStorage===undefined?window.localStorage:providedStorage;if(!storage)throw new Error();}
 catch{warning='Speicher nicht verfügbar: Änderungen gelten nur bis zum Neuladen. Bitte Sicherung exportieren.';}
 function read(){
  if(!storage)return;
  try{const raw=storage.getItem(PERSONAL_KEY);data=raw===null?empty():decode(JSON.parse(raw),ids);blocked=false;warning='';}
  catch{blocked=true;warning='Gespeicherte Daten sind nicht lesbar. Sie bleiben unangetastet. Eigene Daten löschen oder eine gültige Sicherung importieren.';}
 }
 read();
 function save(){
  if(!storage)return;
  try{storage.setItem(PERSONAL_KEY,JSON.stringify(data));warning='';}
  catch{warning='Speichern fehlgeschlagen: Änderungen gelten nur bis zum Neuladen. Bitte Sicherung exportieren.';}
 }
 function checkId(id){if(!Number.isInteger(id)||!ids.has(id))throw new Error('Unbekannte Startplatz-ID.');}
 return {
  get warning(){return warning;},
  get(id){checkId(id);return {...(data.sites[id]||{favourite:false,note:''})};},
  set(id,changes){
   checkId(id);if(blocked)throw new Error(warning);
   const entry={...this.get(id),...changes};
   if(typeof entry.favourite!=='boolean'||typeof entry.note!=='string'||entry.note.length>NOTE_LIMIT)throw new Error(`Notizen dürfen höchstens ${NOTE_LIMIT} Zeichen enthalten.`);
   if(entry.favourite||entry.note)data.sites[id]={favourite:entry.favourite,note:entry.note};else delete data.sites[id];
   save();
  },
  export(){return JSON.stringify(data,null,2);},
  import(text){
   if(typeof text!=='string'||text.length>BACKUP_LIMIT)throw new Error('Die Sicherung ist zu gross.');
   let next;try{next=decode(JSON.parse(text),ids);}catch(error){throw new Error('Sicherung nicht importiert: '+error.message);}
   data=next;blocked=false;save();
  },
  clear(){
   if(storage){try{storage.removeItem(PERSONAL_KEY);warning='';}catch{warning='Löschen im Gerätespeicher fehlgeschlagen. Bitte die Website-Daten im Browser löschen.';return false;}}
   data=empty();blocked=false;return true;
  },
  reload(){read();}
 };
}
