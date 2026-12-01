import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from './lib/supabase'
import LoginPage from './LoginPage'
import { LayoutDashboard,Search,Library,GraduationCap,MessageSquare,Handshake,FolderKanban,ShieldCheck,FileText,Plus,LogOut,Menu,X,BookOpen,Users,CheckCircle2,Clock3,ArrowUpRight } from 'lucide-react'

const spaces=[
 ['research','Recherche et études',Search,'Études de marché, besoins, concurrence et rapports'],
 ['library','Bibliothèque de connaissances',Library,'Livres, auteurs, ressources et références vérifiées'],
 ['programs','Programmes éducatifs',GraduationCap,'Parcours, modules, leçons et évaluations'],
 ['communication','Communication',MessageSquare,'Idées, scripts et calendrier éditorial'],
 ['partnerships','Partenariats et experts',Handshake,'Experts, formateurs et organisations'],
 ['operations','Opérations',FolderKanban,'Missions, tâches et échéances'],
 ['quality','Tests et qualité',ShieldCheck,'Retours, anomalies et contrôles'],
 ['decisions','Rapports et décisions',FileText,'Indicateurs, bilans et décisions']
] as const
type Item={id:string;title:string;module_key:string;status:string;priority:string;due_at:string|null}
const statusLabel:Record<string,string>={todo:'À faire',in_progress:'En cours',blocked:'Bloqué',review:'À vérifier',done:'Terminé'}

export default function App(){
 const [user,setUser]=useState<string|null>(null)
 const [authReady,setAuthReady]=useState(false)
 const [role,setRole]=useState('')
 const [member,setMember]=useState<boolean|null>(null)
 const [error,setError]=useState('')
 const [section,setSection]=useState('overview'),[items,setItems]=useState<Item[]>([]),[query,setQuery]=useState(''),[show,setShow]=useState(false),[title,setTitle]=useState(''),[module,setModule]=useState('library'),[saving,setSaving]=useState(false),[mobile,setMobile]=useState(false)

 useEffect(()=>{
  if(!supabase){setAuthReady(true);return}
  let mounted=true
  supabase.auth.getSession().then(({data})=>{if(!mounted)return;setUser(data.session?.user.email??null);setAuthReady(true)})
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   if(!mounted)return
   setUser(session?.user.email??null)
   if(!session){setMember(null);setRole('');setItems([])}
  })
  return()=>{mounted=false;subscription.unsubscribe()}
 },[])

 useEffect(()=>{
  if(!supabase||!user)return
  let cancelled=false
  async function loadMembership(){
   const client=supabase
   if(!client)return
   const {data:{user:authUser}}=await client.auth.getUser()
   if(!authUser||cancelled)return
   const {data,error:membershipError}=await client.from('workspace_members').select('role,is_active').eq('user_id',authUser.id).maybeSingle()
   if(cancelled)return
   if(membershipError){setError(membershipError.message);setMember(false);return}
   setMember(!!data?.is_active)
   setRole(data?.role??'')
  }
  void loadMembership()
  return()=>{cancelled=true}
 },[user])

 useEffect(()=>{
  if(member===true)void loadItems()
 },[member])

 async function loadItems(){
  const client=supabase
  if(!client)return
  const {data,error:loadError}=await client.from('work_items').select('id,title,module_key,status,priority,due_at').order('created_at',{ascending:false}).limit(100)
  if(loadError)setError(loadError.message)
  else setItems((data??[]) as Item[])
 }

 async function logout(){
  const client=supabase
  if(!client)return
  const {error:logoutError}=await client.auth.signOut()
  if(logoutError)setError(logoutError.message)
 }

 async function addItem(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  const client=supabase
  if(!client)return
  setSaving(true)
  const {error:insertError}=await client.from('work_items').insert({title:title.trim(),module_key:module})
  setSaving(false)
  if(insertError){setError(insertError.message);return}
  setShow(false);setTitle('')
  await loadItems()
 }

 const filtered=items.filter(item=>(section==='overview'||item.module_key===section)&&item.title.toLowerCase().includes(query.toLowerCase()))
 const count=(status:string)=>items.filter(item=>item.status===status).length

 if(!authReady)return <div className="center"><div className="logo">GU</div><p>Chargement de votre espace…</p></div>
 if(!supabase)return <LoginPage/>
 if(!user)return <LoginPage/>
 if(member===null)return <div className="center"><div className="logo">GU</div><p>Vérification de vos accès…</p></div>
 if(member===false)return <div className="center"><h1>Votre compte est prêt, mais l'espace n'est pas encore initialisé.</h1><p>Actualisez la page. Si le problème persiste, contactez l'administrateur.</p><button className="primary" onClick={()=>window.location.reload()}>Actualiser</button><button className="secondary" onClick={()=>void logout()}>Se déconnecter</button></div>

 const current=spaces.find(space=>space[0]===section)
 return <div className="layout">
  {mobile&&<button className="scrim" onClick={()=>setMobile(false)} aria-label="Fermer"/>}
  <aside className={mobile?'sidebar open':'sidebar'}>
   <div className="brand"><div className="logo small">GU</div><div><b>Get-Up</b><small>WORKSPACE</small></div><button className="close" onClick={()=>setMobile(false)}><X/></button></div>
   <div className="workspace"><b>Get-Up Academy</b><small>Espace collaboratif</small></div>
   <nav>
    <p>ESPACE DE TRAVAIL</p>
    <button className={section==='overview'?'active':''} onClick={()=>{setSection('overview');setMobile(false)}}><LayoutDashboard/>Vue générale</button>
    <p>CONNAISSANCES</p>
    {spaces.slice(0,3).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}
    <p>DÉVELOPPEMENT</p>
    {spaces.slice(3,5).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}
    <p>PILOTAGE</p>
    {spaces.slice(5).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}
   </nav>
   <div className="sidefoot"><span>Ensemble, construisons le savoir.</span><button onClick={()=>void logout()}><LogOut/>Se déconnecter</button></div>
  </aside>
  <main>
   <header><button className="hamb" onClick={()=>setMobile(true)}><Menu/></button><div className="breadcrumb">Get-Up Academy <span>/</span> {current?.[1]??'Vue générale'}</div><div className="header-right"><div className="search"><Search/><input placeholder="Rechercher une tâche" value={query} onChange={event=>setQuery(event.target.value)}/></div><div className="identity"><b>{user.split('@')[0]}</b><small>{role==='admin'?'Administrateur':'Collaborateur'}</small></div></div></header>
   <section className="content">
    <div className="heading"><div><small className="eyebrow">{section==='overview'?'TABLEAU DE BORD':'ESPACE COLLABORATIF'}</small><h1>{section==='overview'?'Bonjour et bienvenue.':current?.[1]}</h1><p>{section==='overview'?'Suivons ensemble la construction de Get-Up Academy.':current?.[3]}</p></div><button className="primary" onClick={()=>setShow(true)}><Plus/>Nouvelle tâche</button></div>
    {section==='overview'&&<><div className="stats"><article><BookOpen/><span>Éléments suivis</span><b>{items.length}</b></article><article><Clock3/><span>En cours</span><b>{count('in_progress')}</b></article><article><Users/><span>À vérifier</span><b>{count('review')}</b></article><article><CheckCircle2/><span>Terminées</span><b>{count('done')}</b></article></div><div className="section-title"><h2>Les huit espaces de travail</h2><p>Une fonction distincte pour chaque chantier.</p></div><div className="spaces">{spaces.map(([key,name,Icon,description],index)=><button className="space" key={key} onClick={()=>setSection(key)}><span className={'space-icon c'+(index%3)}><Icon/></span><span><b>{name}</b><small>{description}</small></span><ArrowUpRight/></button>)}</div></>}
    <div className="section-title tasktitle"><div><h2>{section==='overview'?'Activité récente':'Tâches et éléments'}</h2><p>{filtered.length} élément(s) affiché(s)</p></div><button className="subtle" onClick={()=>void loadItems()}>Actualiser</button></div>
    <div className="tablebox">{filtered.length===0?<div className="empty"><FolderKanban/><b>Aucune tâche pour le moment</b><span>Ajoutez une tâche pour commencer à organiser le travail de l'équipe.</span></div>:<table><thead><tr><th>ÉLÉMENT</th><th>ESPACE</th><th>STATUT</th><th>PRIORITÉ</th><th>ÉCHÉANCE</th></tr></thead><tbody>{filtered.map(item=><tr key={item.id}><td><b>{item.title}</b></td><td>{spaces.find(space=>space[0]===item.module_key)?.[1]??item.module_key}</td><td><span className={'status '+item.status}>{statusLabel[item.status]??item.status}</span></td><td>{item.priority}</td><td>{item.due_at??'—'}</td></tr>)}</tbody></table>}</div>
   </section>
   <footer>GET-UP WORKSPACE <i>•</i> Un espace pour apprendre, structurer et construire.</footer>
  </main>
  {show&&<div className="overlay" onClick={()=>setShow(false)}><form className="dialog" onSubmit={addItem} onClick={event=>event.stopPropagation()}><div className="dialogtop"><h2>Créer une tâche</h2><button type="button" onClick={()=>setShow(false)}>✕</button></div><label>Titre<input value={title} onChange={event=>setTitle(event.target.value)} required placeholder="Ex. Identifier des experts en entrepreneuriat"/></label><label>Espace<select value={module} onChange={event=>setModule(event.target.value)}>{spaces.map(([key,name])=><option value={key} key={key}>{name}</option>)}</select></label><div className="dialogactions"><button type="button" className="secondary" onClick={()=>setShow(false)}>Annuler</button><button className="primary" disabled={saving}>{saving?'Enregistrement…':'Créer la tâche'}</button></div></form></div>}
  {error&&<button className="toast" onClick={()=>setError('')}>{error} ×</button>}
 </div>
}
