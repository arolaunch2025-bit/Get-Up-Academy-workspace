import { useEffect,useState } from 'react'
import { Cloud,CloudOff,RefreshCw,CheckCircle2,AlertCircle } from 'lucide-react'
import { getSyncSnapshot,subscribeSync,syncNow,type SyncSnapshot } from '../lib/sync-engine'
export default function SyncStatus(){
 const [state,setState]=useState<SyncSnapshot>(getSyncSnapshot())
 useEffect(()=>subscribeSync(setState),[])
 return <div className={'sync-status '+(!state.online?'offline':state.pending?'pending':'synced')} title={state.error||'État de synchronisation'}>
  {!state.online?<CloudOff/>:state.syncing?<RefreshCw className="spin"/>:state.error?<AlertCircle/>:state.pending?<Cloud/>:<CheckCircle2/>}
  <span>{!state.online?'Hors ligne':state.syncing?'Synchronisation…':state.pending?state.pending+' modification(s) en attente':state.error?'Synchronisation à vérifier':'Synchronisé'}</span>
  {state.online&&state.pending>0&&<button onClick={()=>void syncNow()} aria-label="Synchroniser maintenant"><RefreshCw/></button>}
 </div>
}
