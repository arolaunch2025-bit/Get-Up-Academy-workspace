import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ArrowLeft, CalendarDays, Clock3, Save, Users } from 'lucide-react'
import type { WorkItem } from './types'
import WorkbooksTable from './WorkbooksTable'
import {cacheRecords,readCached,queueMutation} from '../../lib/offline-db'

type Props={client:SupabaseClient;item:WorkItem;onBack:()=>void;onChanged:(item:WorkItem)=>void}
type Space={id:string;overview:string|null;working_notes:string|null;updated_at?:string}
type TeamMember={user_id:string;display_name:string}

const statusOptions=[['todo','À faire'],['in_progress','En cours'],['blocked','Bloqué'],['review','À vérifier'],['done','Terminé']] as const
const priorityOptions=[['low','Basse'],['normal','Normale'],['high','Haute'],['urgent','Urgente']] as const

export default function WorkItemDetail({client,item,onBack,onChanged}:Props){
 const [space,setSpace]=useState<Space|null>(null)
 const [overview,setOverview]=useState('')
 const [notes,setNotes]=useState('')
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [message,setMessage]=useState('')
 const [team,setTeam]=useState<TeamMember[]>([])

 useEffect(()=>{
  let cancelled=false
  async function load(){
   setLoading(true)
   const cached=await readCached<Space>('work-space:'+item.id)
   if(!navigator.onLine){
    const local=cached??{id:item.id,overview:null,working_notes:null,updated_at:new Date().toISOString()}
    setSpace(local);setOverview(local.overview??'');setNotes(local.working_notes??'');setLoading(false);return
   }
   const {data,error}=await client.from('work_item_spaces').select('id,overview,working_notes,updated_at').eq('work_item_id',item.id).maybeSingle()
   if(cancelled)return
   if(error){if(cached){setSpace(cached);setOverview(cached.overview??'');setNotes(cached.working_notes??'')}else setMessage(error.message);setLoading(false);return}
   if(data){const current=data as Space;setSpace(current);setOverview(current.overview??'');setNotes(current.working_notes??'');await cacheRecords('work-space:'+item.id,current)}
   else{
    const {data:created,error:createError}=await client.from('work_item_spaces').insert({work_item_id:item.id}).select('id,overview,working_notes').single()
    if(createError)setMessage(createError.message)
    else if(created){const current=created as Space;setSpace(current);setOverview('');setNotes('');await cacheRecords('work-space:'+item.id,current)}
   }
   setLoading(false)
  }
  void load()
  return()=>{cancelled=true}
 },[client,item.id])

 useEffect(()=>{
  let cancelled=false
  async function loadTeam(){
   const cached=await readCached<TeamMember[]>('workspace-team')
   if(!navigator.onLine){if(cached)setTeam(cached);return}
   const {data:members}=await client.from('workspace_members').select('user_id').eq('is_active',true)
   if(!members?.length)return
   const {data:profiles}=await client.from('profiles').select('user_id,display_name').in('user_id',members.map(member=>member.user_id))
   if(cancelled)return
   const list=(profiles??[]).map(profile=>({user_id:profile.user_id,display_name:profile.display_name??'Collaborateur'}))
   setTeam(list);await cacheRecords('workspace-team',list)
  }
  void loadTeam()
  return()=>{cancelled=true}
 },[client])

 async function saveSpace(){
  if(!space)return
  setSaving(true);setMessage('')
  const values={overview,working_notes:notes}
  if(navigator.onLine){const {error}=await client.from('work_item_spaces').update(values).eq('id',space.id);if(error){setMessage(error.message);setSaving(false);return}}
  else await queueMutation({table:'work_item_spaces',operation:'update',values:{...values,updated_at:new Date().toISOString()},filters:{id:space.id},expectedUpdatedAt:space.id===item.id?undefined:space.updated_at})
  const updated={...space,...values};setSpace(updated);await cacheRecords('work-space:'+item.id,updated);setMessage(navigator.onLine?'Modifications enregistrées.':'Enregistré sur cet appareil. En attente de synchronisation.')
  setSaving(false)
 }

 async function updateItem(field:'status'|'priority'|'due_at',value:string){
  const values={[field]:value||null}
  if(navigator.onLine){const {error}=await client.from('work_items').update(values).eq('id',item.id);if(error){setMessage(error.message);return}}
  else await queueMutation({table:'work_items',operation:'update',values,filters:{id:item.id},expectedUpdatedAt:item.updated_at})
  onChanged({...item,[field]:value} as WorkItem)
 }

 async function assignMember(value:string){
  const assignee_id=value||null
  if(navigator.onLine){const {error}=await client.from('work_items').update({assignee_id}).eq('id',item.id);if(error){setMessage(error.message);return}}
  else await queueMutation({table:'work_items',operation:'update',values:{assignee_id},filters:{id:item.id},expectedUpdatedAt:item.updated_at})
  onChanged({...item,assignee_id})
 }

 async function saveDescription(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  await saveSpace()
 }

 return <div className="work-detail">
  <div className="work-detail-top"><button className="back-link" onClick={onBack}><ArrowLeft/> Retour aux missions</button><div className="work-detail-actions"><span className="work-meta"><Users/> Espace partagé</span></div></div>
  <div className="work-title-row"><div><small className="eyebrow">MISSION DE TRAVAIL</small><h1>{item.title}</h1><p>{item.description||'Développe cette mission en recherches, fiches documentées et livrables concrets.'}</p></div><div className="work-status-controls"><label>Responsable<select value={item.assignee_id??''} onChange={e=>void assignMember(e.target.value)}><option value="">Non attribuée</option>{team.map(person=><option key={person.user_id} value={person.user_id}>{person.display_name}</option>)}</select></label><label>Statut<select value={item.status} onChange={e=>void updateItem('status',e.target.value)}>{statusOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Priorité<select value={item.priority} onChange={e=>void updateItem('priority',e.target.value)}>{priorityOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></div></div>
  <div className="work-detail-meta"><span><Clock3/> {item.status==='in_progress'?'En cours':item.status==='done'?'Terminée':item.status==='review'?'À vérifier':item.status==='blocked'?'Bloquée':'À faire'}</span><label><CalendarDays/> Échéance <input type="date" value={item.due_at??''} onChange={e=>void updateItem('due_at',e.target.value)}/></label></div>
  <div className="work-section-heading"><div><h2>Contexte et consignes</h2><p>Précise le résultat attendu et conserve les notes utiles à l'équipe.</p></div><button className="secondary" onClick={()=>void saveSpace()} disabled={saving}><Save/>{saving?'Enregistrement…':'Enregistrer'}</button></div>
  {loading?<div className="workbook-empty">Ouverture de l'espace de travail…</div>:<form className="work-notes" onSubmit={saveDescription}><label>Objectif et résultat attendu<textarea rows={3} value={overview} onChange={e=>setOverview(e.target.value)} placeholder="Ex. Identifier 30 artisans actifs au Burkina Faso, documenter leur spécialité, leur région et au moins une source de vérification."/></label><label>Notes de travail<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Méthode de recherche, critères, consignes, difficultés rencontrées…"/></label></form>}
  {space&&<WorkbooksTable client={client} spaceId={space.id}/>}
  {message&&<p className="work-message" role="status">{message}</p>}
 </div>
}
