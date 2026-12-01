import type { SupabaseClient } from '@supabase/supabase-js'
import { queueMutation,cacheRecords,readCached } from '../../lib/offline-db'

export const peopleColumns = [
  ['name','Nom complet','text',240],
  ['profession','Métier / spécialité','text',190],
  ['region','Région','text',150],
  ['city','Ville / localité','text',150],
  ['phone','Téléphone','phone',150],
  ['email','E-mail','email',200],
  ['profile','Profil / réseau social','url',220],
  ['status','Statut de recherche','select',160],
] as const
export const researchColumns = [
  ['subject','Sujet / constat','text',240],
  ['region','Zone géographique','text',160],
  ['finding','Résultat','long_text',260],
  ['source','Source principale','url',240],
  ['reliability','Fiabilité','select',150],
  ['date','Date de collecte','date',150],
] as const
const defaultOptions:Record<string,string[]>={status:['À examiner','À contacter','Contacté','Qualifié','Non retenu'],reliability:['À vérifier','Partiellement vérifié','Vérifié','Validé']}

async function currentUserId(client:SupabaseClient){
 const {data:{session}}=await client.auth.getSession()
 return session?.user.id??null
}
export async function createWorkbook(client:SupabaseClient,spaceId:string,name:string,template:'custom'|'people_directory'|'research_register'){
 const userId=await currentUserId(client)
 if(!userId)throw new Error('Une première connexion en ligne est nécessaire avant le travail hors connexion.')
 const id=crypto.randomUUID()
 const now=new Date().toISOString()
 const payload={id,work_item_space_id:spaceId,name,template_key:template,created_by:userId,created_at:now,updated_at:now}
 if(navigator.onLine){
  const {error}=await client.from('workbooks').insert(payload)
  if(error)throw error
 }else await queueMutation({table:'workbooks',operation:'upsert',values:payload})
 const source=template==='people_directory'?peopleColumns:template==='research_register'?researchColumns:[]
 let createdColumns:Array<Record<string,unknown>>=[]
 if(source.length){
  const columns=source.map(([key,label,type,width],index)=>({id:crypto.randomUUID(),workbook_id:id,name:label,column_key:key,data_type:type,width_px:width,sort_order:index,options:defaultOptions[key]??[],is_required:false,created_at:now,updated_at:now}))
  createdColumns=columns
  if(navigator.onLine){const {error}=await client.from('workbook_columns').insert(columns);if(error)throw error}
  else for(const column of columns)await queueMutation({table:'workbook_columns',operation:'upsert',values:column})
 }
 const previous=await readCached<Array<{id:string;name:string;description:null;template_key:string;updated_at:string}>>('books:'+spaceId)??[]
 await cacheRecords('books:'+spaceId,[...previous,{id,name,description:null,template_key:template,updated_at:now}])
 await cacheRecords('workbook:'+id,{columns:createdColumns,rows:[],cells:[],sources:[]})
 return id
}
export async function addWorkbookColumn(client:SupabaseClient,workbookId:string,name:string,type:string){
 const userId=await currentUserId(client)
 if(!userId)throw new Error('Une première connexion en ligne est nécessaire avant le travail hors connexion.')
 const key=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')||'field'
 let existing:{column_key:string}[]=[]
 if(navigator.onLine){const {data}=await client.from('workbook_columns').select('column_key').eq('workbook_id',workbookId).like('column_key',key+'%');existing=data??[]}
 const uniqueKey=existing.some(c=>c.column_key===key)?key+'_'+crypto.randomUUID().slice(0,8):key
 const now=new Date().toISOString()
 const payload={id:crypto.randomUUID(),workbook_id:workbookId,name,column_key:uniqueKey,data_type:type,sort_order:existing.length+100,options:type==='select'?['À examiner','En cours','Terminé']:[],is_required:false,width_px:180,created_at:now,updated_at:now}
 if(navigator.onLine){const {error}=await client.from('workbook_columns').insert(payload);if(error)throw error}
 else await queueMutation({table:'workbook_columns',operation:'upsert',values:payload})
 return payload
}
export async function addWorkbookRow(client:SupabaseClient,workbookId:string,nextOrder:number){
 const userId=await currentUserId(client)
 if(!userId)throw new Error('Une première connexion en ligne est nécessaire avant le travail hors connexion.')
 const payload={id:crypto.randomUUID(),workbook_id:workbookId,row_order:nextOrder,created_by:userId,updated_at:new Date().toISOString()}
 if(navigator.onLine){const {error}=await client.from('workbook_rows').insert(payload);if(error)throw error}
 else await queueMutation({table:'workbook_rows',operation:'upsert',values:payload})
 return {id:payload.id,row_order:payload.row_order,updated_at:payload.updated_at}
}
export async function saveCell(client:SupabaseClient,rowId:string,columnId:string,value:unknown,existing?:{id:string;updated_at?:string}){
 const userId=await currentUserId(client)
 const now=new Date().toISOString()
 const payload={id:crypto.randomUUID(),row_id:rowId,column_id:columnId,value:value===''?null:value,updated_by:userId,updated_at:now}
 if(navigator.onLine){const {error}=await client.from('workbook_cells').upsert(payload,{onConflict:'row_id,column_id'});if(error)throw error}
 else if(existing?.id)await queueMutation({table:'workbook_cells',operation:'update',values:{value:payload.value,updated_by:userId,updated_at:new Date().toISOString()},filters:{id:existing.id},expectedUpdatedAt:existing.updated_at})
 else await queueMutation({table:'workbook_cells',operation:'upsert',values:payload,onConflict:'row_id,column_id'})
}
