import { useEffect,useState } from 'react'
import type { FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { X,ExternalLink,MessageCircle,History,Send,UserRound } from 'lucide-react'
import type { WorkbookColumn,WorkbookSource } from './types'
import {cacheRecords,readCached,queueMutation} from '../../lib/offline-db'

type Props={client:SupabaseClient;rowId:string;columns:WorkbookColumn[];values:Record<string,string>;sources:WorkbookSource[];onClose:()=>void}
type Comment={id:string;row_id:string;body:string;created_at:string;created_by:string}
type Activity={id:string;action:string;entity_type:string;details:Record<string,unknown>;created_at:string;actor_id:string|null}
type Person={user_id:string;display_name:string|null}
export default function RecordDetailModal({client,rowId,columns,values,sources,onClose}:Props){
 const [comments,setComments]=useState<Comment[]>([])
 const [activity,setActivity]=useState<Activity[]>([])
 const [people,setPeople]=useState<Record<string,string>>({})
 const [draft,setDraft]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 useEffect(()=>{
  let active=true
  async function load(){
   if(!navigator.onLine){
    const [cachedComments,cachedActivity,cachedPeople]=await Promise.all([readCached<Comment[]>('comments:'+rowId),readCached<Activity[]>('activity:'+rowId),readCached<Record<string,string>>('workspace-people')])
    if(!active)return
    setComments(cachedComments??[]);setActivity(cachedActivity??[]);setPeople(cachedPeople??{});return
   }
   const [c,a,p]=await Promise.all([
    client.from('workbook_row_comments').select('id,body,created_at,created_by').eq('row_id',rowId).order('created_at',{ascending:false}),
    client.from('work_item_activity').select('id,action,entity_type,details,created_at,actor_id').eq('row_id',rowId).order('created_at',{ascending:false}).limit(50),
    client.from('profiles').select('user_id,display_name')
   ])
   if(!active)return
   if(c.error)setError(c.error.message);else{const list=(c.data??[]) as Comment[];setComments(list);await cacheRecords('comments:'+rowId,list)}
   if(a.error)setError(a.error.message);else{const list=(a.data??[]) as Activity[];setActivity(list);await cacheRecords('activity:'+rowId,list)}
   if(p.data){const map=Object.fromEntries((p.data as Person[]).map(person=>[person.user_id,person.display_name??'Membre']));setPeople(map);await cacheRecords('workspace-people',map)}
  }
  void load()
  return()=>{active=false}
 },[client,rowId])
 async function addComment(event:FormEvent){
  event.preventDefault();if(!draft.trim())return
  setBusy(true);setError('')
  const {data:{session}}=await client.auth.getSession()
  if(!session?.user.id){setError('Une première connexion en ligne est nécessaire.');setBusy(false);return}
  const comment:Comment={id:crypto.randomUUID(),row_id:rowId,body:draft.trim(),created_by:session.user.id,created_at:new Date().toISOString()}
  if(navigator.onLine){
   const {data,error:insertError}=await client.from('workbook_row_comments').insert(comment).select('id,body,created_at,created_by').single()
   if(insertError)setError(insertError.message)
   else if(data){const next=[data as Comment,...comments];setComments(next);await cacheRecords('comments:'+rowId,next);setDraft('')}
  }else{
   await queueMutation({table:'workbook_row_comments',operation:'upsert',values:comment})
   const next=[comment,...comments];setComments(next);await cacheRecords('comments:'+rowId,next);setDraft('')
  }
  setBusy(false)
 }
 function formatDate(value:string){return new Date(value).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})}
 return <div className="overlay record-overlay" onClick={onClose}>
  <section className="dialog record-dialog" onClick={event=>event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Fiche détaillée">
   <div className="dialogtop"><div><small className="eyebrow">FICHE INDIVIDUELLE</small><h2>{columns.map(column=>values[column.column_key]).find(Boolean)||'Détail de la fiche'}</h2></div><button type="button" onClick={onClose}><X/></button></div>
   <div className="record-content">
    <section className="record-section"><h3>Informations</h3><div className="record-fields">{columns.map(column=><div key={column.id}><small>{column.name}</small><b>{values[column.column_key]||'—'}</b></div>)}</div></section>
    <section className="record-section"><h3>Sources documentaires <span>{sources.length}</span></h3>{sources.length===0?<p className="record-muted">Aucune source attachée à cette fiche.</p>:<div className="record-sources">{sources.map(source=><article key={source.id}><b>{source.label}</b>{source.url&&<a href={source.url} target="_blank" rel="noreferrer">{source.url}<ExternalLink/></a>}{source.note&&<p>{source.note}</p>}<small>{source.source_type} · {source.accessed_at}</small></article>)}</div>}</section>
    <section className="record-section"><h3><MessageCircle/> Observations et commentaires <span>{comments.length}</span></h3><form className="record-comment-form" onSubmit={addComment}><textarea value={draft} onChange={event=>setDraft(event.target.value)} placeholder="Ajouter une observation, une vérification ou une consigne…" rows={3}/><button className="primary" disabled={busy||!draft.trim()}><Send/>{busy?'Envoi…':'Commenter'}</button></form>{comments.map(comment=><article className="record-comment" key={comment.id}><span className="record-avatar"><UserRound/></span><div><b>{people[comment.created_by]??'Membre'}</b><small>{formatDate(comment.created_at)}</small><p>{comment.body}</p></div></article>)}</section>
    <section className="record-section"><h3><History/> Historique de la fiche</h3>{activity.length===0?<p className="record-muted">L'historique apparaîtra au fil des modifications.</p>:<div className="record-timeline">{activity.map(event=><article key={event.id}><i/><div><b>{event.entity_type.replace('workbook_','').replaceAll('_',' ')} · {event.action==='insert'?'création':event.action==='update'?'modification':'suppression'}</b><small>{event.actor_id?people[event.actor_id]??'Membre':'Système'} · {formatDate(event.created_at)}</small></div></article>)}</div>}</section>
   </div>
   {error&&<p className="workbook-error">{error}</p>}
   <div className="dialogactions"><button className="secondary" onClick={onClose}>Fermer</button></div>
  </section>
 </div>
}
