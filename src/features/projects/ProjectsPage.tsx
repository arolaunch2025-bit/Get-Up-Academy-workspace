import {useCallback,useEffect,useMemo,useState} from 'react'
import type {FormEvent} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
import {Activity,ArrowLeft,ArrowUpRight,Atom,Baby,BookOpen,BriefcaseBusiness,Calculator,ChevronRight,Cpu,Folder,FolderKanban,GraduationCap,Grid2X2,Heart,HeartHandshake,Languages,List,Plus,Route,Search,Settings,Sparkles,Sprout,Trash2,Utensils,Wrench,X} from 'lucide-react'
import type {LucideIcon} from 'lucide-react'
import WorkItemDetail from '../work-items/WorkItemDetail'
import {cacheRecords,readCached,queueMutation} from '../../lib/offline-db'
import type {WorkItem} from '../work-items/types'
type Props={client:SupabaseClient}
type Project={id:string;project_key:string;title:string;description:string;icon_name:string;sort_order:number}
type Subproject={id:string;project_id:string;subproject_key:string;code:string;title:string;description:string;icon_name:string;sort_order:number;source_niches:string[];is_pathway:boolean}
type Task=WorkItem & {subproject_id:string|null}
const icons:Record<string,LucideIcon>={'wrench':Wrench,'sparkles':Sparkles,'graduation-cap':GraduationCap,'heart-handshake':HeartHandshake,'route':Route,'utensils':Utensils,'laptop':Cpu,'briefcase-business':BriefcaseBusiness,'hammer':Wrench,'settings':Settings,'bird':Activity,'fish':Activity,'sprout':Sprout,'calculator':Calculator,'handshake':HeartHandshake,'megaphone':Activity,'brain':Sparkles,'activity':Activity,'scissors':Activity,'droplets':Activity,'sun':Sparkles,'book-open':BookOpen,'school':GraduationCap,'university':GraduationCap,'languages':Languages,'atom':Atom,'cpu':Cpu,'baby':Baby,'blocks':Folder,'users':Heart,'heart':Heart,'folder':Folder}
const statusLabels:Record<string,string>={todo:'À faire',in_progress:'En cours',blocked:'Bloquée',review:'À vérifier',done:'Terminée',cancelled:'Annulée'}
const priorityLabels:Record<string,string>={low:'Basse',normal:'Normale',high:'Haute',urgent:'Urgente'}
function missionCategory(task:Task):'research'|'recruitment'|'partnership'|'communication'|'other'{
 const title=task.title.toLowerCase()
 if(task.module_key==='research'||/étude|etude|études marketing|études de marché|étude de marché|market research/.test(title))return 'research'
 if(task.module_key==='recruitment'||/recrut|identifier, vérifier et recruter|recruter des experts/.test(title))return 'recruitment'
 if(/partenariat/.test(title)||task.module_key==='partnerships'&&!/recrut|expert/.test(title))return 'partnership'
 if(task.module_key==='communication'||/communication|podcast|interview|émission|publication/.test(title))return 'communication'
 return 'other'
}
export default function ProjectsPage({client}:Props){
 const [projects,setProjects]=useState<Project[]>([]),[subprojects,setSubprojects]=useState<Subproject[]>([]),[tasks,setTasks]=useState<Task[]>([])
 const [project,setProject]=useState<Project|null>(null),[subproject,setSubproject]=useState<Subproject|null>(null),[selected,setSelected]=useState<Task|null>(null)
 const [view,setView]=useState<'grid'|'list'>('grid'),[query,setQuery]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('')
 const [showCreate,setShowCreate]=useState(false),[newTitle,setNewTitle]=useState(''),[newDescription,setNewDescription]=useState(''),[saving,setSaving]=useState(false)
 const load=useCallback(async()=>{
  setLoading(true);setError('')
  if(!navigator.onLine){
   const cached=await readCached<{projects:Project[];subprojects:Subproject[]}>('academy-project-hierarchy')
   if(cached){setProjects(cached.projects);setSubprojects(cached.subprojects)}
   else setError('Aucune donnée de projets enregistrée sur cet appareil. Connecte-toi une première fois pour la télécharger.')
   setLoading(false);return
  }
  const [p,s]=await Promise.all([client.from('academy_projects').select('*').eq('is_active',true).order('sort_order'),client.from('academy_subprojects').select('*').eq('is_active',true).order('sort_order')])
  if(p.error||s.error){
   const cached=await readCached<{projects:Project[];subprojects:Subproject[]}>('academy-project-hierarchy')
   if(cached){setProjects(cached.projects);setSubprojects(cached.subprojects)}else setError(p.error?.message??s.error?.message??'Chargement impossible')
   setLoading(false);return
  }
  const projects=(p.data??[]) as Project[],subprojects=(s.data??[]) as Subproject[]
  setProjects(projects);setSubprojects(subprojects);await cacheRecords('academy-project-hierarchy',{projects,subprojects})
  setLoading(false)
 },[client])
 const loadTasks=useCallback(async(id:string)=>{
  if(!navigator.onLine){const cached=await readCached<Task[]>('project-tasks:'+id);setTasks(cached??[]);return}
  const {data,error:e}=await client.from('work_items').select('id,title,description,module_key,status,priority,due_at,assignee_id,is_archived,consolidated_into_work_item_id,subproject_id').eq('subproject_id',id).eq('is_archived',false).order('created_at')
  if(e){const cached=await readCached<Task[]>('project-tasks:'+id);if(cached)setTasks(cached);else setError(e.message);return}
  const list=(data??[]) as Task[];setTasks(list);await cacheRecords('project-tasks:'+id,list)
 },[client])
 useEffect(()=>{void load();const f=()=>{void load();if(subproject)void loadTasks(subproject.id)};window.addEventListener('guw-pull',f);return()=>window.removeEventListener('guw-pull',f)},[load])
 useEffect(()=>{if(subproject)void loadTasks(subproject.id);else setTasks([])},[subproject?.id,loadTasks])
 const projectSubs=useMemo(()=>subprojects.filter(s=>s.project_id===project?.id),[subprojects,project])
 const filteredSubs=useMemo(()=>projectSubs.filter(s=>(s.title+' '+s.description+' '+s.source_niches.join(' ')).toLowerCase().includes(query.toLowerCase())),[projectSubs,query])
 const filteredProjects=useMemo(()=>projects.filter(p=>(p.title+' '+p.description).toLowerCase().includes(query.toLowerCase())),[projects,query])
 const groupedTasks=useMemo(()=>{
  const definitions=[['research','Études marketing'],['recruitment','Recrutements'],['partnership','Partenariats'],['other','Autres missions'],['communication','Communication']] as const
  return definitions.map(([key,label])=>({key,label,items:tasks.filter(task=>missionCategory(task)===key)})).filter(group=>group.items.length>0)
 },[tasks])
 async function createTask(e:FormEvent){e.preventDefault();if(!subproject||!newTitle.trim())return;setSaving(true);setError('');const {data:{session}}=await client.auth.getSession();if(!session?.user.id){setError('Une première connexion en ligne est nécessaire avant de créer une mission hors connexion.');setSaving(false);return}const now=new Date().toISOString();const payload={id:crypto.randomUUID(),title:newTitle.trim(),description:newDescription.trim()||null,module_key:'operations',status:'todo',priority:'normal',due_at:null,assignee_id:null,created_by:session.user.id,subproject_id:subproject.id,created_at:now,updated_at:now};if(navigator.onLine){const {data,error:e2}=await client.from('work_items').insert(payload).select('id,title,description,module_key,status,priority,due_at,assignee_id,is_archived,consolidated_into_work_item_id,subproject_id').single();if(e2)setError(e2.message);else if(data){setTasks(old=>[...old,data as Task]);setNewTitle('');setNewDescription('');setShowCreate(false)}}else{await queueMutation({table:'work_items',operation:'upsert',values:payload});const task=payload as Task;setTasks(old=>[...old,task]);await cacheRecords('project-tasks:'+subproject.id,[...tasks,task]);setNewTitle('');setNewDescription('');setShowCreate(false)}setSaving(false)}
 async function removeTask(t:Task){if(!window.confirm('Supprimer cette mission et son espace de travail ?'))return;if(navigator.onLine){const {error:e}=await client.from('work_items').delete().eq('id',t.id);if(e){setError(e.message);return}}else await queueMutation({table:'work_items',operation:'delete',filters:{id:t.id}});const next=tasks.filter(x=>x.id!==t.id);setTasks(next);if(subproject)await cacheRecords('project-tasks:'+subproject.id,next)}
 const Icon=({name,size=22}:{name:string;size?:number})=>{const I=icons[name]??Folder;return <I size={size}/>}
 if(selected)return <WorkItemDetail client={client} item={selected} onBack={()=>{setSelected(null);if(subproject)void loadTasks(subproject.id)}} onChanged={updated=>{const next={...updated,subproject_id:selected.subproject_id};setSelected(next);setTasks(old=>old.map(t=>t.id===updated.id?{...t,...updated,subproject_id:t.subproject_id}:t))}}/>
 return <section className="projects-page">
  <div className="projects-top"><div><small className="eyebrow">ARCHITECTURE DE L’ACADÉMIE</small><h1>Projets</h1><p>Les cinq grands projets, leurs domaines et toutes les missions qui les font avancer.</p></div><div className="projects-view-toggle"><button className={view==='grid'?'active':''} onClick={()=>setView('grid')} title="Affichage en grille"><Grid2X2/></button><button className={view==='list'?'active':''} onClick={()=>setView('list')} title="Affichage en liste"><List/></button></div></div>
  <div className="projects-search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un projet, un domaine ou une niche…"/></div>
  {error&&<div className="workbook-error">{error}<button onClick={()=>setError('')}>Fermer</button></div>}
  {loading?<div className="workbook-empty">Chargement des projets…</div>:selected?null:!project?<><div className="projects-summary"><b>{projects.length} projets</b><span>{subprojects.length} sous-projets · organisation en cinq espaces publics</span></div><div className={view==='grid'?'project-cards':'project-list'}>{filteredProjects.map(p=>{const subCount=subprojects.filter(s=>s.project_id===p.id).length;return <button key={p.id} className="project-card" onClick={()=>{setProject(p);setQuery('')}}><span className="project-card-icon"><Icon name={p.icon_name} size={27}/></span><span className="project-card-content"><small>PROJET {p.sort_order}</small><b>{p.title}</b><span>{p.description}</span><em>{subCount} sous-projets</em></span><ArrowUpRight className="project-card-arrow"/></button>})}</div></>:!subproject?<><div className="projects-breadcrumb"><button onClick={()=>{setProject(null);setQuery('')}}><ArrowLeft/> Tous les projets</button><ChevronRight/><b>Projet {project.sort_order} · {project.title}</b></div><div className="projects-section-heading"><div><small className="eyebrow">SOUS-PROJETS</small><h2>{project.title}</h2><p>{project.description}</p></div><span>{projectSubs.length} domaines</span></div><div className={view==='grid'?'subproject-grid':'subproject-list'}>{filteredSubs.map(s=><button key={s.id} className="subproject-item" onClick={()=>setSubproject(s)}><span className="subproject-folder"><Icon name={s.icon_name} size={34}/></span><span className="subproject-copy"><small>{s.code} · SOUS-PROJET</small><b>{s.title}</b><span>{s.description}</span><em>{s.source_niches.length? s.source_niches.join(' · '):s.is_pathway?'Parcours transversal à construire':'Domaine à développer'}</em></span><span className="subproject-arrow"><ArrowUpRight/></span></button>)}</div></>:<><div className="projects-breadcrumb"><button onClick={()=>{setSubproject(null);setQuery('')}}><ArrowLeft/> {project.title}</button><ChevronRight/><b>{subproject.code}. {subproject.title}</b></div><div className="projects-section-heading task-heading"><div><small className="eyebrow">MISSIONS DU SOUS-PROJET</small><h2><Icon name={subproject.icon_name} size={25}/> {subproject.title}</h2><p>{subproject.description}</p></div><button className="primary" onClick={()=>setShowCreate(true)}><Plus/> Nouvelle mission</button></div>{subproject.source_niches.length>0&&<div className="projects-niche-tags">{subproject.source_niches.map(n=><span key={n}>{n}</span>)}</div>}<div className="projects-task-summary"><b>{tasks.length} missions</b><span>{tasks.filter(t=>t.status==='done').length} terminées · {tasks.filter(t=>t.status==='in_progress').length} en cours · {tasks.filter(t=>t.status==='todo').length} à faire</span></div>{tasks.length===0?<div className="workbook-empty"><Folder/><b>Aucune mission dans ce sous-projet</b><span>Ajoute les missions d’étude, de bibliothèque, d’expertise, de programme ou de communication nécessaires.</span><button className="primary" onClick={()=>setShowCreate(true)}><Plus/> Créer une mission</button></div>:<div className="projects-task-groups">{groupedTasks.map(group=><section className={'projects-task-group group-'+group.key} key={group.key}><div className="projects-task-group-heading"><h3>{group.label}</h3><span>{group.items.length} mission(s)</span></div><div className="projects-task-list">{group.items.map(t=><div className="projects-task-row" key={t.id}><button className="projects-task-open" onClick={()=>setSelected(t)}><span className="task-folder"><FolderKanban/></span><span><b>{t.title}</b><small>{t.description??'Ouvrir le classeur et les informations de la mission'}</small><em><i className={'status '+t.status}>{statusLabels[t.status]??t.status}</i> · {priorityLabels[t.priority]??t.priority}</em></span><ArrowUpRight/></button><button className="projects-task-delete" onClick={()=>void removeTask(t)} title="Supprimer la mission"><Trash2/></button></div>)}</div></section>)}</div>}</>}
  {showCreate&&<div className="overlay" onClick={()=>setShowCreate(false)}><form className="dialog mission-dialog" onSubmit={createTask} onClick={e=>e.stopPropagation()}><div className="dialogtop"><h2>Nouvelle mission · {subproject?.title}</h2><button type="button" onClick={()=>setShowCreate(false)}><X/></button></div><label>Titre de la mission<input autoFocus required value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="Ex. Étude marketing — sous-niche…"/></label><label>Objectif et résultat attendu<textarea rows={3} value={newDescription} onChange={e=>setNewDescription(e.target.value)} placeholder="Décris le résultat attendu, les livrables et les critères de validation…"/></label><div className="dialogactions"><button type="button" className="secondary" onClick={()=>setShowCreate(false)}>Annuler</button><button className="primary" disabled={saving}>{saving?'Création…':'Créer la mission'}</button></div></form></div>}
 </section>
}
