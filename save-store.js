// Keep the original keys and formats readable by already installed releases.
// One bounded pending snapshot per save, even through a long storage outage.
const pending=new Set();
export const hasPendingSaves=()=>pending.size>0;
export function flushPendingSaves(){
 for(const flush of [...pending])flush();
 return !pending.size
}

function parse(raw){
 try{return JSON.parse(raw)}catch{return null}
}

export function saveSlot(key,normalize,valid,merge){
 const backup=key+'.backup';
 let base=normalize(null),memory=base,blocked=false;
 function load(){
   const raw=localStorage.getItem(key);
   // Clearing site data or explicitly deleting a record resets that slot.
   if(raw==null)return normalize(null);
   const data=parse(raw);
   if(valid(data))return normalize(data);
   const copy=parse(localStorage.getItem(backup));
   return valid(copy)?normalize(copy):base
 }
 function flush(){
   let latest;
   try{latest=load();blocked=false}
   catch{blocked=true;return false}
   if(!pending.has(flush)){
     memory=base=latest;return true
   }
   // A second tab can finish a sortie while this one has no write access.
   // Replay only this tab's unsaved changes on top of the latest save.
   memory=normalize(merge(latest,base,memory));
   base=latest;
   const raw=JSON.stringify(memory);
   try{localStorage.setItem(key,raw)}catch{return false}
   base=memory;pending.delete(flush);
   // A failed redundant copy does not invalidate a successful main write.
   try{localStorage.setItem(backup,raw)}catch{}
   return true
 }
 return {
   read(){flush();return normalize(memory)},
   write(next){memory=normalize(next);pending.add(flush);return flush()},
   temporary:()=>blocked||pending.has(flush)
 }
}
