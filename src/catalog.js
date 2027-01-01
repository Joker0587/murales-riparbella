import {mediaPath} from './pro-media.js';
import { murals } from './data/murals.js';
import { extraPlaces } from './data/extraPlaces.js';
import { placesToEat } from './data/placesToEat.js';
import { parkingSpots } from './data/parkingSpots.js';
import { navGoogle } from './utils/navigation.js';
// Name-only legacy records are stored in Supabase under their ORIGINAL name.
// Preserve that key as an immutable ID across renames, reloads and later edits.
// No migration is needed: the existing keys remain exactly the same.
const withStableIds = items => items.map(item => ({...item,id:item.id || item.name}));
export const base = {
  murals, extraPlaces,
  placesToEat: withStableIds(placesToEat),
  parkingSpots: withStableIds(parkingSpots)
};
export const groups = {murals:'Murales',extraPlaces:'Oltre i murales',placesToEat:'Dove fermarsi',parkingSpots:'Parcheggi'};
const common = ['address','lat','lng'];
const fieldsByGroup = {
  murals:['title','artist','year',...common,'it','en','observe','observeEn','directionsNext','directionsNextEn','tags','tagsEn','detailsToFind','detailsToFindEn','pending','badge','image','audioIt','audioEn'],
  extraPlaces:['title','titleEn','category','categoryEn',...common,'intro','introEn','description','descriptionEn','credit','creditEn','image','website'],
  placesToEat:['name','type','typeEn',...common,'bestFor','bestForEn','note','noteEn','phone','website','image'],
  parkingSpots:['name','nameEn','lat','lng','note','noteEn']
};
export const labels = {title:'Titolo',titleEn:'Titolo EN',name:'Nome',nameEn:'Nome EN',artist:'Artista',year:'Anno',address:'Indirizzo',lat:'Latitudine',lng:'Longitudine',it:'Descrizione IT',en:'Descrizione EN',observe:'Cosa osservare IT',observeEn:'Cosa osservare EN',directionsNext:'Prossima tappa IT',directionsNextEn:'Prossima tappa EN',tags:'Tag IT',tagsEn:'Tag EN',detailsToFind:'Dettagli da trovare IT',detailsToFindEn:'Dettagli da trovare EN',pending:'Opera in preparazione',badge:'Etichetta',image:'Foto esistente',audioIt:'Audioguida italiana esistente',audioEn:'Audioguida inglese esistente',category:'Categoria IT',categoryEn:'Categoria EN',intro:'Introduzione IT',introEn:'Introduzione EN',description:'Descrizione IT',descriptionEn:'Descrizione EN',credit:'Crediti IT',creditEn:'Crediti EN',type:'Tipologia IT',typeEn:'Tipologia EN',bestFor:'Specialità IT',bestForEn:'Specialità EN',note:'Note IT',noteEn:'Note EN',phone:'Telefono',website:'Sito web HTTPS'};
export const arrayFields = new Set(['tags','tagsEn','detailsToFind','detailsToFindEn']);
export const mediaFields = new Set(['image','audioIt','audioEn']);
export const coordinates = new Set(['lat','lng']);
export const keyFor = item => item.id || item.name;
export const fields = group => fieldsByGroup[group] || [];
export const mediaOptions = field => [...new Set(Object.values(base).flat().map(i=>i[field]).filter(Boolean))].sort();
export const isRequired = (group,k) => ['lat','lng',group==='murals'||group==='extraPlaces'?'title':'name'].includes(k) ||
  (group==='murals' && ['it','en'].includes(k)) || (group==='extraPlaces' && ['description','descriptionEn'].includes(k));
export const emptyValue = k => arrayFields.has(k)?[]:coordinates.has(k)?'':k==='pending'?false:'';
export const blank = group => Object.fromEntries(fields(group).map(k=>[k,emptyValue(k)]));
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (obj,k) => plain(obj) && Object.hasOwn(obj,k) ? obj[k] : undefined;
export function valid(group,k,v) {
  if (!fields(group).includes(k)) return false;
  if (coordinates.has(k)) return typeof v==='number' && Number.isFinite(v) && Math.abs(v)<=(k==='lat'?90:180);
  if (k==='pending') return typeof v==='boolean';
  if (arrayFields.has(k)) return Array.isArray(v) && v.length<=30 && v.every(x=>typeof x==='string' && x.trim() && x.length<=200);
  if (typeof v!=='string' || v.length>12000 || (isRequired(group,k)&&!v.trim())) return false;
  if (mediaFields.has(k)) return v==='' || mediaOptions(k).includes(v) || !!mediaPath(v,k);
  if (k==='phone') return !v || /^[+0-9 ().-]+$/.test(v);
  if (k==='website' && v) {try {const url=new URL(v);return url.protocol==='https:' && !url.username && !url.password;}catch{return false;}}
  return true;
}
export function normalized(group,item) {
  const clean={};
  for (const k of fields(group)) if (valid(group,k,item[k])) clean[k]=item[k];
  return clean;
}
function withNavigation(group,item,original) {
  if(group==='placesToEat' && (!original || item.lat!==original.lat || item.lng!==original.lng || item.name!==original.name || item.address!==original.address)) item.mapsUrl=navGoogle(item.lat,item.lng);
  return item;
}
// Stable repository IDs are kept; cloud-created items use a unique fixed ID.
export function applyChanges(changes) {
  return Object.fromEntries(Object.entries(base).map(([group,items])=>{
    const groupChanges=own(changes,group);
    const result=items.map(original=>withNavigation(group,{...original,...normalized(group,own(groupChanges,keyFor(original))||{})},original));
    const added=own(own(changes,'added'),group);
    if(plain(added)) for(const [id,value] of Object.entries(added).slice(0,200)){
      if(!/^cloud-[a-f0-9-]{36}$/.test(id)||!plain(value)||result.some(i=>keyFor(i)===id))continue;
      if(fields(group).some(k=>isRequired(group,k)&&!valid(group,k,value[k])))continue;
      result.push(withNavigation(group,{...blank(group),...normalized(group,value),id}));
    }
    return [group,result];
  }));
}
export function prepareChange(row,group,id,item){
  if(!Object.hasOwn(base,group)) throw Error('Sezione non valida.');
  const cleaned={};
  for(const k of fields(group)){
    let value=item[k]??emptyValue(k);
    if(arrayFields.has(k) && Array.isArray(value))value=value.map(x=>typeof x==='string'?x.trim():x).filter(Boolean);
    if(coordinates.has(k) && typeof value==='string' && value.trim())value=Number(value.replace(',','.'));
    if(!valid(group,k,value)) {
      // Existing provisional cards may have empty optional fields; required fields always checked.
      throw Error('Controlla il campo «'+labels[k]+'».');
    }
    cleaned[k]=value;
  }
  const changes=structuredClone(row.changes||{});
  if(/^cloud-[a-f0-9-]{36}$/.test(id)){
    changes.added??={};changes.added[group]??={};changes.added[group][id]=cleaned;
  }else{
    const original=base[group].find(i=>keyFor(i)===id);
    if(!original)throw Error('Scheda non valida.');
    changes[group]??={};
    changes[group][id]=Object.fromEntries(Object.entries(cleaned).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(original[k]??emptyValue(k))));
  }
  if(new TextEncoder().encode(JSON.stringify(changes)).length>900000)throw Error('Archivio troppo grande.');
  return changes;
}
