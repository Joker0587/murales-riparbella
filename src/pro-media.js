export const MEDIA_LIMIT=4000000;
const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','audio/mpeg':'mp3'};
const pathPattern=/^\/api\/guide-media\?path=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp3))$/;
export function mediaPath(value,field){
 const m=typeof value==='string'&&pathPattern.exec(value);
 if(!m || (field==='image' ? m[2]==='mp3' : m[2]!=='mp3'))return null;
 return m[1];
}
export function mediaMime(path){
 return Object.keys(types).find(k=>path.endsWith('.'+types[k]))||null;
}
export async function inspectFile(file,field){
 if(!file || file.size<4 || file.size>MEDIA_LIMIT)throw Error('Scegli un file valido fino a 4 MB.');
 const ext=types[file.type];
 if(!ext || (field==='image'? ext==='mp3':ext!=='mp3'))throw Error('Formato non supportato. Foto JPG, PNG, WebP; audio MP3.');
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const magic=ext==='jpg'?b[0]===255&&b[1]===216&&b[2]===255:ext==='png'?b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10:ext==='webp'?String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP':String.fromCharCode(...b.slice(0,3))==='ID3'||(b[0]===255&&(b[1]&224)===224);
 if(!magic)throw Error('Il contenuto del file non corrisponde al formato.');
 return ext;
}
