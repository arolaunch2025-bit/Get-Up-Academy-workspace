import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ArrowLeft, CalendarDays, Check, Clock3, FileText, Save, Users } from 'lucide-react'
import type { WorkItem } from './types'
import WorkbooksTable from './WorkbooksTable'

type Props={client:SupabaseClient;item:WorkItem;onBack:()=>void;onChanged:(item:WorkItem)=>void}
type Space={id:string;overview:string|null;working_notes:string|null}

const statusOptions=[['todo','À faire'],['in_progress','En cours'],['blocked','Bloqué'],['review','À vérifier'],['done','Terminé']] as const
const priorityOptions=[['low','Basse'],['normal','Normale'],['high','Haute'],['urgent','Urgente']] as const

export default function WorkItemDetail({client,item,onBack,onChanged}:Props){
 const [space,setSpace]=useState<Space|null>(null)
 const [overview,setOverview]=useState('')
 const [notes,setNotes]=useState('')
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [message,setMessage]=useState('')

 useEffect(()=>{
  let cancelled=false
  async function load(){
   setLoading(true)
   const {data,error}=await client.from('work_item_spaces').select('id,overview,working_notes').eq('work_item_id',item.id).maybeSingle()
   if(cancelled)return
   if(error){setMessage(error.message);setLoading(false);return}
   if(data){setSpace(data as Space);setOverview(data.overview??'');setNotes(data.working_notes??'')}
   else{
    const {data:created,error:createError}=await client.from('work_item_spaces').insert({work_item_id:item.id}).select('id,overview,working_notes').single()
    if(createError)setMessage(createError.message)
    else if(created){setSpace(created as Space);setOverview('');setNotes('')}
   }
   setLoading(false)
  }
  void load()
  return()=>{cancelled=true}
 },[client,item.id])

 async function saveSpace(){
  if(!space)return
  setSaving(true);setMessage('')
  const {error}=await client.from('work_item_spaces').update({overview,working_notes:notes}).eq('id',space.id)
  if(error)setMessage(error.message);else setMessage('Modifications enregistrées.')
  setSaving(false)
 }

 async function updateItem(field:'status'|'priority'|'due_at',value:string){
  const {error}=await client.from('work_items').update({[field]:value||null}).eq('id',item.id)
  if(error)setMessage(error.message)
  else onChanged({...item,[field]:value} as WorkItem)
 }

 async function saveDescription(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  await saveSpace()
 }

 return <div className="work-detail">
  <div className="work-detail-top"><button className="back-link" onClick={onBack}><ArrowLeft/> Retour aux missions</button><div className="work-detail-actions"><span className="work-meta"><Users/> Espace partagé</span></div></div>
  <div className="work-title-row"><div><small className="eyebrow">MISSION DE TRAVAIL</small><h1>{item.title}</h1><p>{item.description||'Développe cette mission en recherches, fiches documentées et livrables concrets.'}</p></div><div className="work-status-controls"><label>Statut<select value={item.status} onChange={e=>void updateItem('status',e.target.value)}>{statusOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Priorité<select value={item.priority} onChange={e=>void updateItem('priority',e.target.value)}>{priorityOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></div></div>
  <div className="work-detail-meta"><span><Clock3/> {item.status==='in_progress'?'En cours':item.status==='done'?'Terminée':item.status==='review'?'À vérifier':item.status==='blocked'?'Bloquée':'À faire'}</span><label><CalendarDays/> Échéance <input type="date" value={item.due_at??''} onChange={e=>void updateItem('due_at',e.target.value)}/></label></div>
  <div className="work-section-heading"><div><h2>Contexte et consignes</h2><p>Précise le résultat attendu et conserve les notes utiles à l'équipe.</p></div><button className="secondary" onClick={()=>void saveSpace()} disabled={saving}><Save/>{saving?'Enregistrement…':'Enregistrer'}</button></div>
  {loading?<div className="workbook-empty">Ouverture de l'espace de travail…</div>:<form className="work-notes" onSubmit={saveDescription}><label>Objectif et résultat attendu<textarea rows={3} value={overview} onChange={e=>setOverview(e.target.value)} placeholder="Ex. Identifier 30 artisans actifs au Burkina Faso, documenter leur spécialité, leur région et au moins une source de vérification."/></label><label>Notes de travail<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Méthode de recherche, critères, consignes, difficultés rencontrées…"/></label></form>}
  {space&&<WorkbooksTable client={client} spaceId={space.id}/>}
  {message&&<p className="work-message" role="status">{message}</p>}
 </div>
}
