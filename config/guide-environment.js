// Fixed server/build environment mapping; browser input cannot select a database.
export const PRODUCTION_BRANCH='main';
export const PREVIEW_BRANCHES=['feature/v3.1-content-manager-pro','release/v3.1-production','fix/v3.1.1-kofi','feature/v3.2-immersive-experience'];
export const SUPABASE_HOST='https://teeqndylvwnlopsepzjq.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY='sb_publishable_IjSuQkDFF9-r0s1k0cRJQQ_BmlYN-3J';
export function deploymentMode(env){
 if(env.VERCEL_ENV==='production'&&env.VERCEL_GIT_COMMIT_REF===PRODUCTION_BRANCH)return 'production';
 if(env.VERCEL_ENV==='preview'&&PREVIEW_BRANCHES.includes(env.VERCEL_GIT_COMMIT_REF))return 'preview';
 return 'disabled';
}
export const guideConfig = mode => mode==='production'
 ? {mode,prefix:'guide31live',editors:'guide31live_editors',bucket:'guide31live-media'}
 : mode==='preview' ? {mode,prefix:'guide31',editors:'guide_editors',bucket:'guide31-media'} : null;
// The single immutable file in the approved published snapshot at release.
export const LEGACY_MEDIA=['71ce51dc-35f0-4f9b-8d68-7c91dcf17fed.jpg'];
export const mediaUrl=path=>'/api/guide-media?path='+path;
export function referencesMedia(changes,path){
 const expected=mediaUrl(path);
 function visit(v){
  if(v===null||typeof v!=='object')return false;
  return Object.entries(v).some(([k,x])=> (['image','audioIt','audioEn'].includes(k)&&x===expected)||visit(x));
 }
 return visit(changes);
}
