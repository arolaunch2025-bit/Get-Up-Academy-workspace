create table public.work_item_spaces (
  id uuid primary key default gen_random_uuid(),
  work_item_id uuid not null unique references public.work_items(id) on delete cascade,
  overview text,
  working_notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.workbooks (
  id uuid primary key default gen_random_uuid(),
  work_item_space_id uuid not null references public.work_item_spaces(id) on delete cascade,
  name text not null,
  description text,
  template_key text not null default 'custom' check (template_key in ('custom','people_directory','research_register')),
  sort_order integer not null default 0,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.workbook_columns (
  id uuid primary key default gen_random_uuid(),
  workbook_id uuid not null references public.workbooks(id) on delete cascade,
  name text not null,
  column_key text not null,
  data_type text not null default 'text' check (data_type in ('text','long_text','url','email','phone','number','date','select','boolean')),
  options jsonb not null default '[]'::jsonb,
  is_required boolean not null default false,
  sort_order integer not null default 0,
  width_px integer not null default 180 check (width_px between 90 and 600),
  created_at timestamptz not null default now(),
  unique (workbook_id, column_key)
);
create table public.workbook_rows (
  id uuid primary key default gen_random_uuid(),
  workbook_id uuid not null references public.workbooks(id) on delete cascade,
  row_order integer not null default 0,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.workbook_cells (
  id uuid primary key default gen_random_uuid(),
  row_id uuid not null references public.workbook_rows(id) on delete cascade,
  column_id uuid not null references public.workbook_columns(id) on delete cascade,
  value jsonb not null default 'null'::jsonb,
  updated_by uuid default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (row_id, column_id)
);
create table public.workbook_row_sources (
  id uuid primary key default gen_random_uuid(),
  row_id uuid not null references public.workbook_rows(id) on delete cascade,
  label text not null,
  url text,
  source_type text not null default 'reference' check (source_type in ('primary','reference','social_profile','website','directory','other')),
  note text,
  accessed_at date not null default current_date,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index workbooks_space_idx on public.workbooks(work_item_space_id, sort_order);
create index workbook_columns_order_idx on public.workbook_columns(workbook_id, sort_order);
create index workbook_rows_order_idx on public.workbook_rows(workbook_id, row_order);
create index workbook_cells_row_idx on public.workbook_cells(row_id);
create index workbook_row_sources_row_idx on public.workbook_row_sources(row_id);
create or replace function private.touch_workspace_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin new.updated_at = now(); return new; end;
$$;
revoke all on function private.touch_workspace_updated_at() from public;
create or replace function private.ensure_work_item_space()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
 insert into public.work_item_spaces(work_item_id, created_by)
 values (new.id, coalesce(new.created_by, auth.uid()))
 on conflict (work_item_id) do nothing;
 return new;
end;
$$;
revoke all on function private.ensure_work_item_space() from public;
create trigger work_items_create_space after insert on public.work_items
for each row execute function private.ensure_work_item_space();
insert into public.work_item_spaces(work_item_id, created_by)
select id, created_by from public.work_items on conflict (work_item_id) do nothing;
create trigger work_item_spaces_touch before update on public.work_item_spaces
for each row execute function private.touch_workspace_updated_at();
create trigger workbooks_touch before update on public.workbooks
for each row execute function private.touch_workspace_updated_at();
create trigger workbook_rows_touch before update on public.workbook_rows
for each row execute function private.touch_workspace_updated_at();
do $$
declare t text;
begin
 foreach t in array array['work_item_spaces','workbooks','workbook_columns','workbook_rows','workbook_cells','workbook_row_sources'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('grant select, insert, update, delete on public.%I to authenticated',t);
  execute format('create policy %I on public.%I for select to authenticated using (private.is_workspace_member())',t||'_member_select',t);
  execute format('create policy %I on public.%I for insert to authenticated with check (private.is_workspace_member())',t||'_member_insert',t);
  execute format('create policy %I on public.%I for update to authenticated using (private.is_workspace_member()) with check (private.is_workspace_member())',t||'_member_update',t);
  execute format('create policy %I on public.%I for delete to authenticated using (private.is_workspace_member())',t||'_member_delete',t);
 end loop;
end $$;
