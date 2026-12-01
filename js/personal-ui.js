import {esc} from './common.js?v=20261201-1';
import {createPersonalStore,PERSONAL_KEY,NOTE_LIMIT,BACKUP_LIMIT} from './personal-data.js?v=20261201-1';
/** Small integration surface: filter rows, append detail HTML, then bindDetails. */
export function createPersonalUI(sites,host,onChange){
 const store=createPersonalStore(sites.map(s=>s.id)),drafts=new Map();
 let onlyFavourites=new URLSearchParams(window.location.search).get('favourites')==='1';
 host.innerHTML=`<div class="personal-toolbar"><label class="toggle"><input type="checkbox" data-personal-filter> Nur meine Favoriten <span data-personal-count></span></label><details class="personal-backup"><summary>Eigene Daten &amp; Sicherung</summary><p>Favoriten und Notizen bleiben in diesem Browser auf diesem Gerät. Kein Konto, keine Synchronisierung. Browserdaten können verloren gehen. Eine Sicherung enthält auch deine privaten Notizen.</p><div class="personal-actions"><button type="button" class="mini-action" data-personal-export>Sicherung exportieren</button><label class="mini-action personal-import">Sicherung importieren<input type="file" accept="application/json,.json" data-personal-import></label><button type="button" class="mini-action" data-personal-clear>Alle eigenen Daten löschen</button></div></details><p class="personal-status" data-personal-status role="status" aria-live="polite"></p></div>`;
 const find=s=>host.querySelector(s);
 const filter=find('[data-personal-filter]');filter.checked=onlyFavourites;
 function update(message=''){
  find('[data-personal-count]').textContent=`(${sites.filter(s=>store.get(s.id).favourite).length})`;
  find('[data-personal-status]').textContent=[message,store.warning].filter(Boolean).join(' ');
 }
 function notify(kind){update();onChange(kind);}
 function syncNavigation(){
  document.querySelectorAll('.topnav a[href],a.brand[href]').forEach(anchor=>{
   const target=new URL(anchor.getAttribute('href'),window.location.href);target.searchParams.delete('favourites');
   if(onlyFavourites)target.searchParams.set('favourites','1');anchor.href=target.href;
  });
 }
 function writeView(){const url=new URL(window.location.href);url.searchParams.delete('favourites');if(onlyFavourites)url.searchParams.set('favourites','1');try{window.history.replaceState(null,'',url);}catch{}syncNavigation();}
 filter.addEventListener('input',()=>{onlyFavourites=filter.checked;writeView();notify('filter');});
 find('[data-personal-export]').addEventListener('click',()=>{
  const blob=new Blob([store.export()],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='jura-meine-startplaetze.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);update('Sicherung erstellt. Bitte die heruntergeladene Datei sicher aufbewahren.');
 });
 find('[data-personal-import]').addEventListener('change',async event=>{
  const input=event.target,file=input.files?.[0];if(!file)return;
  try{
   if(file.size>BACKUP_LIMIT)throw new Error('Die Sicherung ist zu gross.');
   const contents=await file.text();
   // Validate before asking to replace; a failed import leaves current data intact.
   const preview=createPersonalStore(sites.map(s=>s.id),null);preview.import(contents);
   if(!window.confirm('Alle bisherigen Favoriten und Notizen durch diese Sicherung ersetzen? Ungespeicherte Notizen werden verworfen.'))return;
   store.import(contents);drafts.clear();notify('replace');update('Sicherung importiert. Unbekannte Startplatz-IDs werden übersprungen.');
  }catch(error){update(error.message);}finally{input.value='';}
 });
 find('[data-personal-clear]').addEventListener('click',()=>{
  if(window.confirm('Alle Favoriten und persönlichen Notizen auf diesem Gerät löschen? Ungespeicherte Notizen werden verworfen.')){
   if(store.clear()){drafts.clear();notify('replace');update('Eigene Daten gelöscht.');}else update();
  }
 });
 window.addEventListener('storage',event=>{if(event.key===PERSONAL_KEY||event.key===null){store.reload();notify('external');}});
 update();
 return {
  syncNavigation,
  filter(rows){return onlyFavourites?rows.filter(s=>store.get(s.id).favourite):rows;},
  marker(id){const entry=store.get(id);return `${entry.favourite?' ★':''}${entry.note?' · Notiz':''}`;},
  reset(){onlyFavourites=false;filter.checked=false;writeView();update();},
  detailHTML(site){
   const entry=store.get(site.id);
   return `<section class="personal-panel" data-personal-site="${site.id}" aria-label="Eigene Angaben zu ${esc(site.Startplatz)}"><h3>Meine Angaben</h3><p>Privat auf diesem Gerät. Persönliche Notizen sind keine geprüften Startplatzangaben. Gilt für alle Startpositionen dieses Eintrags.</p><button type="button" class="mini-action" data-personal-favourite aria-pressed="${entry.favourite}">${entry.favourite?'★ Favorit entfernen':'☆ Als Favorit merken'}</button><label for="personal-note-${site.id}">Meine persönliche Notiz</label><textarea id="personal-note-${site.id}" rows="4" maxlength="${NOTE_LIMIT}" data-personal-note aria-describedby="personal-help-${site.id}">${esc(entry.note)}</textarea><small id="personal-help-${site.id}">Höchstens ${NOTE_LIMIT} Zeichen. Änderungen mit «Notiz speichern» sichern.</small><div class="personal-actions"><button type="button" class="mini-action" data-personal-save>Notiz speichern</button><button type="button" class="mini-action" data-personal-delete>Notiz löschen</button></div><p data-personal-message role="status" aria-live="polite"></p></section>`;
  },
  refreshDetails(root){
   root.querySelectorAll('[data-personal-site]').forEach(panel=>{
    const id=Number(panel.dataset.personalSite),entry=store.get(id),button=panel.querySelector('[data-personal-favourite]');
    panel.querySelector('[data-personal-note]').value=drafts.has(id)?drafts.get(id):entry.note;
    button.setAttribute('aria-pressed',String(entry.favourite));button.textContent=entry.favourite?'★ Favorit entfernen':'☆ Als Favorit merken';
    panel.querySelector('[data-personal-message]').textContent=drafts.has(id)?'Ungespeicherte Änderung.':'';
   });
  },
  bindDetails(root){
   this.refreshDetails(root);
   root.querySelectorAll('[data-personal-site]').forEach(panel=>{
    const id=Number(panel.dataset.personalSite),note=panel.querySelector('[data-personal-note]'),button=panel.querySelector('[data-personal-favourite]'),message=panel.querySelector('[data-personal-message]');
    function apply(changes,kind,text){try{store.set(id,changes);if(Object.hasOwn(changes,'note'))drafts.delete(id);const entry=store.get(id);button.setAttribute('aria-pressed',String(entry.favourite));button.textContent=entry.favourite?'★ Favorit entfernen':'☆ Als Favorit merken';message.textContent=[text,drafts.has(id)?'Ungespeicherte Änderung.':'',store.warning].filter(Boolean).join(' ');notify(kind);}catch(error){message.textContent=error.message;}}
    note.addEventListener('input',()=>{if(note.value===store.get(id).note)drafts.delete(id);else drafts.set(id,note.value);message.textContent=drafts.has(id)?'Ungespeicherte Änderung.':'';});
    button.addEventListener('click',()=>apply({favourite:!store.get(id).favourite},'favourite','Favorit aktualisiert.'));
    panel.querySelector('[data-personal-save]').addEventListener('click',()=>apply({note:note.value},'note','Notiz gespeichert.'));
    panel.querySelector('[data-personal-delete]').addEventListener('click',()=>{if(window.confirm('Diese persönliche Notiz löschen?')){try{store.set(id,{note:''});drafts.delete(id);note.value='';message.textContent=['Notiz gelöscht.',store.warning].filter(Boolean).join(' ');notify('note');}catch(error){message.textContent=error.message;}}});
   });
  }
 };
}
