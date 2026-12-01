import type { SupabaseClient } from '@supabase/supabase-js'
import {cacheRecords,readCached,queueMutation} from '../../lib/offline-db'
import {createWorkbook} from './workbook-service'
export type SavedWorkbookTemplate={id:string;name:string;description:string|null;category:string;columns:Array<{id?:string;name:string;column_key:string;data_type:string;options:string[];is_required:boolean;sort_order:number;width_px:number}>}
export async function listWorkbookTemplates(client:SupabaseClient){
 if(!navigator.onLine)return await readCached<SavedWorkbookTemplate[]>('workbook-templates')??[]
 const {data,error}=await client.from('workbook_templates').select('id,name,description,category,workbook_template_columns(*)').order('created_at',{ascending:false})
 if(error){const cached=await readCached<SavedWorkbookTemplate[]>('workbook-templates');if(cached)return cached;throw error}
 const list=(data??[]).map((item:any)=>({id:item.id,name:item.name,description:item.description,category:item.category,columns:item.workbook_template_columns??[]})) as SavedWorkbookTemplate[]
 await cacheRecords('workbook-templates',list);return list
}
export async function saveWorkbookTemplate(client:SupabaseClient,name:string,category:string,columns:SavedWorkbookTemplate['columns']){
 const {data:{session}}=await client.auth.getSession()
 if(!session?.user.id)throw new Error('Une première connexion en ligne est nécessaire.')
 const id=crypto.randomUUID()
 const template={id,name,category,created_by:session.user.id,description:null}
 const defs=columns.map((column,index)=>({id:crypto.randomUUID(),template_id:id,name:column.name,column_key:column.column_key,data_type:column.data_type,options:column.options??[],is_required:column.is_required??false,sort_order:index,width_px:column.width_px??180}))
 if(navigator.onLine){
  const {error}=await client.from('workbook_templates').insert(template);if(error)throw error
  if(defs.length){const {error:columnError}=await client.from('workbook_template_columns').insert(defs);if(columnError)throw columnError}
 }else{
  await queueMutation({table:'workbook_templates',operation:'upsert',values:template})
  for(const def of defs)await queueMutation({table:'workbook_template_columns',operation:'upsert',values:def})
 }
 const cached=await readCached<SavedWorkbookTemplate[]>('workbook-templates')??[]
 await cacheRecords('workbook-templates',[{...template,columns:defs},...cached] as SavedWorkbookTemplate[])
 return id
}
export async function createWorkbookFromTemplate(client:SupabaseClient,spaceId:string,name:string,templateId:string){
 const templates=await listWorkbookTemplates(client)
 const template=templates.find(item=>item.id===templateId)
 if(!template)throw new Error('Le modèle demandé est introuvable sur cet appareil.')
 const workbookId=await createWorkbook(client,spaceId,name,'custom')
 const defs=template.columns.map((column,index)=>({id:crypto.randomUUID(),workbook_id:workbookId,name:column.name,column_key:column.column_key,data_type:column.data_type,options:column.options??[],is_required:column.is_required??false,sort_order:index,width_px:column.width_px??180}))
 if(navigator.onLine){if(defs.length){const {error}=await client.from('workbook_columns').insert(defs);if(error)throw error}}
 else for(const def of defs)await queueMutation({table:'workbook_columns',operation:'upsert',values:def})
 await cacheRecords('workbook:'+workbookId,{columns:defs,rows:[],cells:[],sources:[]})
 return workbookId
}
