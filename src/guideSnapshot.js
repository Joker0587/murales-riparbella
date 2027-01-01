export const SNAPSHOT_KEY=import.meta.env?.VITE_GUIDE_ENV==='production'?'riparbella-published-catalog-v31-live':'riparbella-published-catalog-v31';
export function validRow(row){
  return row && Number.isInteger(row.revision) && row.revision>=0 && row.changes && typeof row.changes==='object' && !Array.isArray(row.changes);
}
export function readSnapshot(storage){
  try{const row=JSON.parse(storage.getItem(SNAPSHOT_KEY));return validRow(row)?row:null;}catch{return null;}
}
export function saveSnapshot(storage,row){
  if(!validRow(row))return false;
  try{storage.setItem(SNAPSHOT_KEY,JSON.stringify({revision:row.revision,changes:row.changes}));return true;}catch{return false;}
}
