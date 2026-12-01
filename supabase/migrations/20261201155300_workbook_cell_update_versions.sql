create trigger workbook_cells_touch before update on public.workbook_cells
for each row execute function private.touch_workspace_updated_at();
