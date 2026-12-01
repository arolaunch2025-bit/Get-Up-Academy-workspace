import type { SupabaseClient } from '@supabase/supabase-js'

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

const defaultOptions: Record<string,string[]> = {
  status: ['À examiner','À contacter','Contacté','Qualifié','Non retenu'],
  reliability: ['À vérifier','Partiellement vérifié','Vérifié','Validé'],
}

export async function createWorkbook(
  client: SupabaseClient,
  spaceId: string,
  name: string,
  template: 'custom' | 'people_directory' | 'research_register',
) {
  const { data, error } = await client.from('workbooks')
    .insert({ work_item_space_id: spaceId, name, template_key: template })
    .select('id').single()
  if (error) throw error
  const source = template === 'people_directory' ? peopleColumns
    : template === 'research_register' ? researchColumns : []
  if (source.length) {
    const columns = source.map(([key,label,type,width], index) => ({
      workbook_id: data.id, name: label, column_key: key,
      data_type: type, width_px: width, sort_order: index,
      options: defaultOptions[key] ?? [],
    }))
    const { error: columnError } = await client.from('workbook_columns').insert(columns)
    if (columnError) throw columnError
  }
  return data.id as string
}

export async function addWorkbookColumn(
  client: SupabaseClient,
  workbookId: string,
  name: string,
  type: string,
) {
  const key = name.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'') || 'field'
  const { data: existing } = await client.from('workbook_columns')
    .select('column_key').eq('workbook_id', workbookId).like('column_key', `${key}%`)
  const uniqueKey = existing?.some((c: {column_key:string})=>c.column_key===key)
    ? `${key}_${Date.now().toString(36)}` : key
  const { error } = await client.from('workbook_columns').insert({
    workbook_id: workbookId, name, column_key: uniqueKey, data_type: type,
    sort_order: (existing?.length ?? 0) + 100,
    options: type === 'select' ? ['À examiner','En cours','Terminé'] : [],
  })
  if (error) throw error
}

export async function addWorkbookRow(client: SupabaseClient, workbookId: string, nextOrder: number) {
  const { error } = await client.from('workbook_rows').insert({ workbook_id: workbookId, row_order: nextOrder })
  if (error) throw error
}

export async function saveCell(client: SupabaseClient, rowId: string, columnId: string, value: unknown) {
  const { error } = await client.from('workbook_cells').upsert(
    { row_id: rowId, column_id: columnId, value: value === '' ? null : value },
    { onConflict: 'row_id,column_id' },
  )
  if (error) throw error
}
