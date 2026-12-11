import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Plus, Search, FolderKanban, ArrowUpRight, CalendarDays } from 'lucide-react'
import type { WorkItem } from './types'
import WorkItemDetail from './WorkItemDetail'
import {cacheRecords,readCached,queueMutation} from '../../lib/offline-db'

type Props={client:SupabaseClient;moduleKey?:string;moduleName?:string}
const labels:Record<string,string>={todo:'À faire',in_progress:'En cours',blocked:'Bloquée',review:'À vérifier',done:'Terminée',cancelled:'Annulée'}
const priorities:Record<string,string>={low:'Basse',normal:'Normale',high:'Haute',urgent:'Urgente'}

export default function WorkItemsPage({client,moduleKey,moduleName}:Props){
 const [items,setItems]=useState<WorkItem[]>([])
 const [selected,setSelected]=useState<WorkItem|null>(null)
 const [loading,setLoading]=useState(true)
 const [search,setSearch]=useState('')
 const [showCreate,setShowCreate]=useState(false)
 const [title,setTitle]=useState('')
 const [description,setDescription]=useState('')
 const [priority,setPriority]=useState('normal')
 const [dueAt,setDueAt]=useState('')
 const [saving,setSaving]=useState(false)
 const [error,setError]=useState('')

 async function load(){
  setLoading(true)
  const cacheKey='work-items:'+(moduleKey??'all')
  if(!navigator.onLine){const cached=await readCached<WorkItem[]>(cacheKey);if(cached)setItems(cached.filter(item=>!item.is_archived));setLoading(false);return}
  let request=client.from('work_items').select('id,title,description,module_key,status,priority,due_at,assignee_id,is_archived,consolidated_into_work_item_id').eq('is_archived',false).order('created_at',{ascending:false})
  if(moduleKey)request=request.eq('module_key',moduleKey)
  const {data,error:loadError}=await request.limit(200)
  if(loadError){const cached=await readCached<WorkItem[]>(cacheKey);if(cached)setItems(cached);else setError(loadError.message)}
  else{const list=(data??[]) as WorkItem[];setItems(list);await cacheRecords(cacheKey,list)}
  setLoading(false)
 }
 useEffect(()=>{void load();const refresh=()=>void load();window.addEventListener('guw-pull',refresh);return()=>window.removeEventListener('guw-pull',refresh)},[client,moduleKey])
 const filtered=useMemo(()=>items.filter(item=>item.title.toLowerCase().includes(search.toLowerCase())||(item.description??'').toLowerCase().includes(search.toLowerCase())),[items,search])

 async function create(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!title.trim())return
  setSaving(true);setError('')
  const {data:{session}}=await client.auth.getSession()
  const user=session?.user
  const now=new Date().toISOString()
  const item:WorkItem={id:crypto.randomUUID(),updated_at:now,title:title.trim(),description:description.trim()||null,module_key:moduleKey??'operations',status:'todo',priority,due_at:dueAt||null}
  const payload={...item,created_by:user?.id,created_at:now}
  if(navigator.onLine){
   const {data,error:createError}=await client.from('work_items').insert(payload).select('id,title,description,module_key,status,priority,due_at,is_archived,consolidated_into_work_item_id').single()
   if(createError)setError(createError.message)
   else if(data){const saved=data as WorkItem;setItems(current=>[saved,...current]);setSelected(saved);setShowCreate(false);setTitle('');setDescription('');setPriority('normal');setDueAt('')}
  }else{
   if(!user){setError('Connecte-toi au moins une fois en ligne pour créer des missions hors connexion.')}
   else{await queueMutation({table:'work_items',operation:'upsert',values:payload});setItems(current=>[item,...current]);await cacheRecords('work-items:'+(moduleKey??'all'),[item,...items]);setSelected(item);setShowCreate(false);setTitle('');setDescription('');setPriority('normal');setDueAt('')}
  }
  setSaving(false)
 }
 if(selected)return <WorkItemDetail client={client} item={selected} onBack={()=>{setSelected(null);void load()}} onChanged={updated=>{setSelected(updated);setItems(current=>current.map(item=>item.id===updated.id?updated:item))}}/>

 return <section className="work-items-page">
  <div className="work-list-heading"><div><small className="eyebrow">ESPACE DE TRAVAIL</small><h1>{moduleName??'Toutes les missions'}</h1><p>Chaque mission possède son propre espace, ses classeurs, ses sources et ses notes.</p></div><button className="primary" onClick={()=>setShowCreate(true)}><Plus/>Nouvelle mission</button></div>
  <div className="work-list-toolbar"><div className="search"><Search/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher une mission…"/></div><span>{filtered.length} mission(s)</span></div>
  {loading?<div className="workbook-empty">Chargement des missions…</div>:filtered.length===0?<div className="workbook-empty"><FolderKanban/><b>Aucune mission pour le moment</b><span>Crée une mission pour ouvrir un espace de travail et commencer à collecter des informations.</span><button className="primary" onClick={()=>setShowCreate(true)}><Plus/>Créer une mission</button></div>:<div className="work-list">{filtered.map(item=><button className="work-list-item" key={item.id} onClick={()=>setSelected(item)}><span className="work-list-icon"><FolderKanban/></span><span className="work-list-main"><b>{item.title}</b><small>{item.description||'Ouvrir l’espace de travail de cette mission'}</small><span className="work-list-tags"><i className={'status '+item.status}>{labels[item.status]??item.status}</i><i>{priorities[item.priority]??item.priority}</i>{item.due_at&&<i><CalendarDays/> {item.due_at}</i>}</span></span><ArrowUpRight className="work-open"/></button>)}</div>}
  {error&&<div className="workbook-error">{error}<button onClick={()=>setError('')}>Fermer</button></div>}
  {showCreate&&<div className="overlay" onClick={()=>setShowCreate(false)}><form className="dialog mission-dialog" onSubmit={create} onClick={e=>e.stopPropagation()}><div className="dialogtop"><h2>Créer une mission</h2><button type="button" onClick={()=>setShowCreate(false)}>×</button></div><label>Titre de la mission<input autoFocus value={title} onChange={e=>setTitle(e.target.value)} required placeholder="Ex. Identifier des artisans au Burkina Faso"/></label><label>Objectif et résultat attendu<textarea rows={3} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ex. Recenser les artisans, leurs métiers, leurs régions et les sources permettant de vérifier leurs informations."/></label><div className="mission-fields"><label>Priorité<select value={priority} onChange={e=>setPriority(e.target.value)}><option value="low">Basse</option><option value="normal">Normale</option><option value="high">Haute</option><option value="urgent">Urgente</option></select></label><label>Échéance<input type="date" value={dueAt} onChange={e=>setDueAt(e.target.value)}/></label></div><div className="dialogactions"><button type="button" className="secondary" onClick={()=>setShowCreate(false)}>Annuler</button><button className="primary" disabled={saving}>{saving?'Création…':'Créer et ouvrir la mission'}</button></div></form></div>}
 </section>
}
