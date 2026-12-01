create or replace function private.guard_workbook_cell_relation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  row_workbook uuid;
  column_workbook uuid;
begin
  select workbook_id into row_workbook from public.workbook_rows where id = new.row_id;
  select workbook_id into column_workbook from public.workbook_columns where id = new.column_id;
  if row_workbook is null or column_workbook is null or row_workbook <> column_workbook then
    raise exception 'The cell row and column must belong to the same workbook';
  end if;
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function private.guard_workbook_cell_relation() from public;
create trigger workbook_cells_guard_relation
before insert or update on public.workbook_cells
for each row execute function private.guard_workbook_cell_relation();
