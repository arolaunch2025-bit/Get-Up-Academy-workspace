import type { SupabaseClient } from '@supabase/supabase-js'
import { cacheRecords, flushOutbox, pendingMutations, readCached } from './offline-db'
export type SyncSnapshot={online:boolean;pending:number;syncing:boolean;lastSync:string|null;error:string}
const listeners=new Set<(state:SyncSnapshot)=>void>()
let state:SyncSnapshot={online:navigator.onLine,pending:0,syncing:false,lastSync:localStorage.getItem('guw-last-sync'),error:''}
let clientRef:SupabaseClient|null=null
let running=false
function publish(next:Partial<SyncSnapshot>){state={...state,...next,online:navigator.onLine};listeners.forEach(fn=>fn(state))}
export function getSyncSnapshot(){return state}
export function subscribeSync(fn:(state:SyncSnapshot)=>void){listeners.add(fn);fn(state);return()=>{listeners.delete(fn)}}
export function configureSync(client:SupabaseClient){
 clientRef=client
 void refreshPending()
 // Avoid a full Supabase pull on every app launch. Reconcile in the background
 // only when the last successful sync is older than 15 minutes; reconnects
 // and the manual sync action still trigger an immediate sync.
 const last=localStorage.getItem('guw-last-sync')
 const stale=!last||Date.now()-new Date(last).getTime()>15*60*1000
 if(navigator.onLine&&stale)void client.auth.getSession().then(()=>syncNow()).catch(()=>refreshPending())
}
async function refreshPending(){const pending=await pendingMutations();publish({pending:pending.length})}
export async function syncNow(){
 if(!clientRef||!navigator.onLine||running)return
 running=true;publish({syncing:true,error:''})
 try{
  // Push local mutations first. A failed write stops the pull to avoid hiding unsent work.
  const result=await flushOutbox(clientRef)
  await refreshPending()
  if(result.error){publish({error:'Synchronisation interrompue : '+result.error});return}
  // Pull cached feature collections only after all pending writes have been accepted.
  window.dispatchEvent(new Event('guw-pull'))
  const stamp=new Date().toISOString();localStorage.setItem('guw-last-sync',stamp)
  publish({lastSync:stamp})
 }catch(error){publish({error:error instanceof Error?error.message:'Synchronisation impossible'})}
 finally{running=false;publish({syncing:false});await refreshPending()}
}
export async function saveOfflineCache<T>(key:string,data:T){await cacheRecords(key,data)}
export async function loadOfflineCache<T>(key:string){return readCached<T>(key)}
window.addEventListener('online',()=>{publish({online:true});void syncNow()})
window.addEventListener('offline',()=>publish({online:false}))
