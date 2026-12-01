export type WorkItem = {
  id: string
  title: string
  description?: string | null
  module_key: string
  status: string
  priority: string
  due_at: string | null
  assignee_id?: string | null
}
export type Workbook = {
  id: string
  name: string
  description: string | null
  template_key: string
}
export type WorkbookColumn = {
  id: string
  name: string
  column_key: string
  data_type: string
  options: string[]
  is_required: boolean
  sort_order: number
  width_px: number
}
export type WorkbookRow = { id: string; row_order: number }
export type WorkbookCell = { id: string; row_id: string; column_id: string; value: unknown }
export type WorkbookSource = {
  id: string
  row_id: string
  label: string
  url: string | null
  source_type: string
  note: string | null
  accessed_at: string
}
