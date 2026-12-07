import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import LoginPage from './LoginPage'
import WorkItemsPage from './features/work-items/WorkItemsPage'
import EvolutionPage from './features/evolution/EvolutionPage'
import ReportsPage from './features/reports/ReportsPage'
import ProjectsPage from './features/projects/ProjectsPage'
import SyncStatus from './components/SyncStatus'
import { configureSync } from './lib/sync-engine'
import {cachedAccessNeedsRefresh,clearCachedWorkspaceAccess,readCachedWorkspaceAccess,saveCachedWorkspaceAccess} from './lib/local-access'
import { LayoutDashboard,Search,Library,GraduationCap,MessageSquare,Handshake,FolderKanban,ShieldCheck,FileText,LogOut,Menu,X,ArrowUpRight,GitBranch,FolderTree } from 'lucide-react'
if(supabase)configureSync(supabase)
const spaces=[
 ['projects','Projets',FolderTree,'Les cinq projets de l’Académie, leurs sous-projets et missions'],
 ['research','Recherche et études',Search,'Études de marché, besoins, concurrence et rapports'],
 ['library','Bibliothèque de connaissances',Library,'Livres, auteurs, ressources et références vérifiées'],
 ['programs','Programmes éducatifs',GraduationCap,'Parcours, modules, leçons et évaluations'],
 ['communication','Communication',MessageSquare,'Idées, scripts et calendrier éditorial'],
 ['partnerships','Partenariats et experts',Handshake,'Experts, formateurs et organisations'],
 ['operations','Opérations',FolderKanban,'Missions, tâches et échéances'],
 ['quality','Tests et qualité',ShieldCheck,'Retours, anomalies et contrôles'],
 ['decisions','Rapports et décisions',FileText,'Indicateurs, bilans et décisions'],
 ['evolution','Plans et évolution',GitBranch,'Feuille de route, timeline, carte mentale et indicateurs'],
 ['reports','Rapports',FileText,'Fiches récapitulatives et synthèses des missions et classeurs']
] as const
export default function App(){
 const [user,setUser]=useState<string|null>(null),[authReady,setAuthReady]=useState(false),[role,setRole]=useState(''),[member,setMember]=useState<boolean|null>(null),[error,setError]=useState(''),[section,setSection]=useState('overview'),[mobile,setMobile]=useState(false)
 useEffect(()=>{
  if(!supabase){setAuthReady(true);return}
  let mounted=true
  const cached=readCachedWorkspaceAccess()
  if(cached){setUser(cached.email);setMember(true);setRole(cached.role);setAuthReady(true)}
  void supabase.auth.getSession().then(({data})=>{
   if(!mounted)return
   const session=data.session
   if(session?.user){setUser(session.user.email??cached?.email??null);setAuthReady(true)}
   else if(cached&&!navigator.onLine){setUser(cached.email);setMember(true);setRole(cached.role);setAuthReady(true)}
   else {clearCachedWorkspaceAccess();setUser(null);setMember(null);setAuthReady(true)}
  }).catch(()=>{
   if(!mounted)return
   if(cached&&!navigator.onLine){setUser(cached.email);setMember(true);setRole(cached.role)}
   else if(navigator.onLine){clearCachedWorkspaceAccess();setUser(null);setMember(null)}
   setAuthReady(true)
  })
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(!mounted)return
   if(session?.user){setUser(session.user.email??null)}
   else if(event==='SIGNED_OUT'){setUser(null);setMember(null);setRole('');clearCachedWorkspaceAccess()}
  })
  return()=>{mounted=false;subscription.unsubscribe()}
 },[])
 useEffect(()=>{
  if(!supabase||!user)return
  let cancelled=false
  async function verifyMembership(){
   const client=supabase
   if(!client)return
   const cached=readCachedWorkspaceAccess()
   if(!navigator.onLine){
    if(cached){setMember(true);setRole(cached.role)}
    else setMember(false)
    return
   }
   if(cached&&!cachedAccessNeedsRefresh(cached)){
    setMember(true);setRole(cached.role)
    return
   }
   const {data:{session}}=await client.auth.getSession()
   const authUser=session?.user
   if(!authUser||cancelled){
    if(cached){setMember(true);setRole(cached.role)}
    return
   }
   const {data,error:membershipError}=await client.from('workspace_members').select('role,is_active').eq('user_id',authUser.id).maybeSingle()
   if(cancelled)return
   if(membershipError){
    if(cached){setMember(true);setRole(cached.role);setError('Mode hors ligne : les droits du dernier accès validé sont utilisés.')}
    else {setError(membershipError.message);setMember(false)}
    return
   }
   const active=!!data?.is_active
   setMember(active);setRole(data?.role??'')
   if(active)saveCachedWorkspaceAccess({userId:authUser.id,email:authUser.email??cached?.email??'',role:data?.role??'member',active:true})
   else clearCachedWorkspaceAccess()
  }
  void verifyMembership()
  const onOnline=()=>{void verifyMembership()}
  window.addEventListener('online',onOnline)
  return()=>{cancelled=true;window.removeEventListener('online',onOnline)}
 },[user])
 async function logout(){
  const client=supabase
  clearCachedWorkspaceAccess()
  if(!client)return
  const {error:logoutError}=await client.auth.signOut({scope:'local'})
  if(logoutError)setError(logoutError.message)
 }
 if(!authReady)return <div className="center"><div className="logo">GU</div><p>Chargement de votre espace…</p></div>
 if(!supabase||!user)return <LoginPage/>
 if(member===null)return <div className="center"><div className="logo">GU</div><p>Préparation de votre espace…</p></div>
 if(member===false)return <div className="center"><h1>Votre compte n'est pas encore associé au workspace.</h1><p>Actualisez la page. Si le problème persiste, contactez l'administrateur.</p><button className="primary" onClick={()=>window.location.reload()}>Actualiser</button><button className="secondary" onClick={()=>void logout()}>Se déconnecter</button></div>
 const current=spaces.find(s=>s[0]===section)
 return <div className="layout">
  {mobile&&<button className="scrim" onClick={()=>setMobile(false)} aria-label="Fermer"/>}
  <aside className={mobile?'sidebar open':'sidebar'}><div className="brand"><div className="logo small">GU</div><div><b>Get-Up</b><small>WORKSPACE</small></div><button className="close" onClick={()=>setMobile(false)}><X/></button></div><div className="workspace"><b>Get-Up Academy</b><small>Espace collaboratif</small></div>
   <nav><p>ESPACE DE TRAVAIL</p><button className={section==='overview'?'active':''} onClick={()=>{setSection('overview');setMobile(false)}}><LayoutDashboard/>Vue générale</button><p>PROJETS</p><button className={section==='projects'?'active':''} onClick={()=>{setSection('projects');setMobile(false)}}><FolderTree/>Projets</button><p>CONNAISSANCES</p>{spaces.slice(1,4).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}<p>DÉVELOPPEMENT</p>{spaces.slice(4,6).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}<p>PILOTAGE</p>{spaces.slice(6).map(([key,name,Icon])=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setMobile(false)}}><Icon/>{name}</button>)}</nav>
   <div className="sidefoot"><span>Ensemble, construisons le savoir.</span><button onClick={()=>void logout()}><LogOut/>Se déconnecter</button></div>
  </aside>
  <main><header><button className="hamb" onClick={()=>setMobile(true)}><Menu/></button><div className="breadcrumb">Get-Up Academy <span>/</span> {current?.[1]??'Vue générale'}</div><div className="header-right"><SyncStatus/><div className="identity"><b>{user.split('@')[0]}</b><small>{role==='admin'?'Administrateur':'Collaborateur'}</small></div></div></header>
   <section className="content">{section==='projects'?<ProjectsPage client={supabase}/>:section==='overview'?<div className="overview-page"><div className="heading"><div><small className="eyebrow">TABLEAU DE BORD</small><h1>Bonjour et bienvenue.</h1><p>Un espace pour faire avancer les recherches et construire concrètement Get-Up Academy.</p></div></div><div className="section-title"><h2>Les espaces de travail</h2><p>Chaque espace regroupe ses missions et ses outils métier.</p></div><div className="spaces">{spaces.map(([key,name,Icon,description],index)=><button className="space" key={key} onClick={()=>setSection(key)}><span className={'space-icon c'+(index%3)}><Icon/></span><span><b>{name}</b><small>{description}</small></span><ArrowUpRight/></button>)}</div><div className="overview-work"><WorkItemsPage client={supabase}/></div></div>:section==='evolution'?<EvolutionPage client={supabase}/>:section==='reports'?<ReportsPage client={supabase}/>:<WorkItemsPage client={supabase} moduleKey={section} moduleName={current?.[1]}/>}</section>
   <footer>GET-UP WORKSPACE <i>•</i> Un espace pour apprendre, structurer et construire.</footer>
  </main>{error&&<button className="toast" onClick={()=>setError('')}>{error} ×</button>}
 </div>
}
