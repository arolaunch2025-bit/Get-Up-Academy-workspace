alter table public.workbook_columns add column updated_at timestamptz not null default now();
create trigger workbook_columns_touch before update on public.workbook_columns
for each row execute function private.touch_workspace_updated_at();
