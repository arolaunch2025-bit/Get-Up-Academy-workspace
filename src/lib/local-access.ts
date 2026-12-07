export type CachedWorkspaceAccess={
 userId:string
 email:string
 role:string
 active:boolean
 checkedAt:string
}
const KEY='guw-workspace-access-v1'
const MAX_OFFLINE_AGE=30*24*60*60*1000
export function readCachedWorkspaceAccess():CachedWorkspaceAccess|null{
 try{
  const raw=localStorage.getItem(KEY)
  if(!raw)return null
  const value=JSON.parse(raw) as CachedWorkspaceAccess
  if(!value.userId||!value.email||!value.active)return null
  if(Date.now()-new Date(value.checkedAt).getTime()>MAX_OFFLINE_AGE)return null
  return value
 }catch{return null}
}
export function saveCachedWorkspaceAccess(value:Omit<CachedWorkspaceAccess,'checkedAt'>){
 try{localStorage.setItem(KEY,JSON.stringify({...value,checkedAt:new Date().toISOString()}))}catch{/* Storage can be disabled; online access still works. */}
}
export function clearCachedWorkspaceAccess(){
 try{localStorage.removeItem(KEY)}catch{/* Nothing to clear. */}
}
export function cachedAccessNeedsRefresh(value:CachedWorkspaceAccess){
 return Date.now()-new Date(value.checkedAt).getTime()>24*60*60*1000
}
