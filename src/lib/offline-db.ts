export type PendingMutation = {
 id: string
 table: string
 operation: 'upsert' | 'update' | 'delete'
 values?: Record<string, unknown> | Record<string, unknown>[]
 filters?: Record<string, string>
 createdAt: string
 attempts: number
 onConflict?: string
 expectedUpdatedAt?: string
}
const DB_NAME='get-up-workspace-local'
const DB_VERSION=1
const CACHE_STORE='records'
const OUTBOX_STORE='outbox'
function openDb():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,DB_VERSION)
  request.onupgradeneeded=()=>{
   const db=request.result
   if(!db.objectStoreNames.contains(CACHE_STORE))db.createObjectStore(CACHE_STORE,{keyPath:'key'})
   if(!db.objectStoreNames.contains(OUTBOX_STORE))db.createObjectStore(OUTBOX_STORE,{keyPath:'id'})
  }
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
}
export async function cacheRecords<T>(key:string,data:T):Promise<void>{
 const db=await openDb()
 await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction(CACHE_STORE,'readwrite')
  tx.objectStore(CACHE_STORE).put({key,data,savedAt:new Date().toISOString()})
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)
 })
 db.close()
}
export async function readCached<T>(key:string):Promise<T|null>{
 const db=await openDb()
 const value=await new Promise<T|null>((resolve,reject)=>{
  const tx=db.transaction(CACHE_STORE,'readonly')
  const req=tx.objectStore(CACHE_STORE).get(key)
  req.onsuccess=()=>resolve(req.result?.data??null);req.onerror=()=>reject(req.error)
 })
 db.close();return value
}
export async function queueMutation(mutation:Omit<PendingMutation,'id'|'createdAt'|'attempts'> & {id?:string}):Promise<void>{
 if(mutation.operation==='update'&&mutation.filters?.id){
  const existing=(await pendingMutations()).find(item=>item.operation==='update'&&item.table===mutation.table&&item.filters?.id===mutation.filters?.id)
  if(existing){
   await updateMutation({...existing,values:{...(existing.values as Record<string,unknown>),...(mutation.values as Record<string,unknown>)},expectedUpdatedAt:existing.expectedUpdatedAt??mutation.expectedUpdatedAt})
   return
  }
 }
 const db=await openDb()
 const item:PendingMutation={...mutation,id:mutation.id??crypto.randomUUID(),createdAt:new Date().toISOString(),attempts:0}
 await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction(OUTBOX_STORE,'readwrite')
  tx.objectStore(OUTBOX_STORE).put(item)
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)
 })
 db.close()
}
export async function pendingMutations():Promise<PendingMutation[]>{
 const db=await openDb()
 const items=await new Promise<PendingMutation[]>((resolve,reject)=>{
  const req=db.transaction(OUTBOX_STORE,'readonly').objectStore(OUTBOX_STORE).getAll()
  req.onsuccess=()=>resolve(req.result as PendingMutation[]);req.onerror=()=>reject(req.error)
 })
 db.close();return items.sort((a,b)=>a.createdAt.localeCompare(b.createdAt))
}
async function removeMutation(id:string){
 const db=await openDb()
 await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction(OUTBOX_STORE,'readwrite');tx.objectStore(OUTBOX_STORE).delete(id)
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)
 })
 db.close()
}
async function updateMutation(item:PendingMutation){
 const db=await openDb()
 await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction(OUTBOX_STORE,'readwrite');tx.objectStore(OUTBOX_STORE).put(item)
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)
 })
 db.close()
}
export async function flushOutbox(client:{from:(table:string)=>any}):Promise<{sent:number;remaining:number;error?:string}>{
 if(!navigator.onLine)return {sent:0,remaining:(await pendingMutations()).length}
 let sent=0
 const queue=await pendingMutations()
 for(const item of queue){
  let query:any=client.from(item.table)
  if(item.operation==='upsert')query=query.upsert(item.values,item.onConflict?{onConflict:item.onConflict}:undefined)
  if(item.operation==='update'){
   if(item.expectedUpdatedAt&&item.filters?.id){
    const {data:current,error:checkError}=await client.from(item.table).select('updated_at').eq('id',item.filters.id).maybeSingle()
    if(checkError||!current||current.updated_at!==item.expectedUpdatedAt){
     await updateMutation({...item,attempts:item.attempts+1})
     return {sent,remaining:queue.length-sent,error:'Conflit de synchronisation : une donnée a été modifiée ailleurs. Recharge et compare avant de réessayer.'}
    }
   }
   query=query.update(item.values)
   for(const [key,value] of Object.entries(item.filters??{}))query=query.eq(key,value)
   if(item.expectedUpdatedAt){const {data,error}=await query.select('id');if(error){await updateMutation({...item,attempts:item.attempts+1});return {sent,remaining:queue.length-sent,error:error.message}}if(!data?.length){await updateMutation({...item,attempts:item.attempts+1});return {sent,remaining:queue.length-sent,error:'Conflit de synchronisation : cette donnée a changé ou a été supprimée.'}}await removeMutation(item.id);sent++;continue}
  }
  if(item.operation==='delete'){
   if(item.expectedUpdatedAt&&item.filters?.id){
    const {data:current,error:checkError}=await client.from(item.table).select('updated_at').eq('id',item.filters.id).maybeSingle()
    if(checkError||!current||current.updated_at!==item.expectedUpdatedAt){
     await updateMutation({...item,attempts:item.attempts+1})
     return {sent,remaining:queue.length-sent,error:'Conflit de synchronisation : cette fiche a changé ou a été supprimée.'}
    }
   }
   query=query.delete()
   for(const [key,value] of Object.entries(item.filters??{}))query=query.eq(key,value)
  }
  const {error}=await query
  if(error){
   await updateMutation({...item,attempts:item.attempts+1})
   return {sent,remaining:queue.length-sent,error:error.message}
  }
  await removeMutation(item.id);sent++
 }
 return {sent,remaining:(await pendingMutations()).length}
}
export async function clearLocalWorkspaceData(){
 const db=await openDb()
 await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction([CACHE_STORE,OUTBOX_STORE],'readwrite')
  tx.objectStore(CACHE_STORE).clear();tx.objectStore(OUTBOX_STORE).clear()
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)
 })
 db.close()
}
