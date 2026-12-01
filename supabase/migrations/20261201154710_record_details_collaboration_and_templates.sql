-- Record detail, collaboration and reusable workbook templates.
create table public.workbook_row_comments (
 id uuid primary key default gen_random_uuid(),
 row_id uuid not null references public.workbook_rows(id) on delete cascade,
 body text not null check (length(trim(body)) > 0),
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now()
);
create table public.work_item_activity (
 id uuid primary key default gen_random_uuid(),
 work_item_id uuid not null references public.work_items(id) on delete cascade,
 row_id uuid references public.workbook_rows(id) on delete set null,
 actor_id uuid references auth.users(id) on delete set null,
 action text not null,
 entity_type text not null,
 entity_id uuid,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create table public.workbook_templates (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 description text,
 category text not null default 'custom' check (category in ('experts','artisans','schools','organizations','knowledge_resources','custom')),
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.workbook_template_columns (
 id uuid primary key default gen_random_uuid(),
 template_id uuid not null references public.workbook_templates(id) on delete cascade,
 name text not null,
 column_key text not null,
 data_type text not null default 'text' check (data_type in ('text','long_text','url','email','phone','number','date','select','boolean')),
 options jsonb not null default '[]'::jsonb,
 is_required boolean not null default false,
 sort_order integer not null default 0,
 width_px integer not null default 180 check (width_px between 90 and 600),
 unique(template_id,column_key)
);
create index workbook_comments_row_idx on public.workbook_row_comments(row_id,created_at);
create index work_item_activity_item_idx on public.work_item_activity(work_item_id,created_at desc);
create index work_item_activity_row_idx on public.work_item_activity(row_id,created_at desc);
create index workbook_templates_category_idx on public.workbook_templates(category,created_at desc);
create index workbook_template_columns_order_idx on public.workbook_template_columns(template_id,sort_order);
create index work_items_assignee_idx on public.work_items(assignee_id);

alter table public.workbook_row_comments enable row level security;
alter table public.work_item_activity enable row level security;
alter table public.workbook_templates enable row level security;
alter table public.workbook_template_columns enable row level security;

grant select,insert,delete on public.workbook_row_comments to authenticated;
grant select on public.work_item_activity to authenticated;
grant select,insert,update,delete on public.workbook_templates to authenticated;
grant select,insert,update,delete on public.workbook_template_columns to authenticated;

create policy workbook_row_comments_member_select on public.workbook_row_comments
 for select to authenticated using (private.is_workspace_member());
create policy workbook_row_comments_member_insert on public.workbook_row_comments
 for insert to authenticated with check (private.is_workspace_member() and created_by=(select auth.uid()));
create policy workbook_row_comments_member_delete on public.workbook_row_comments
 for delete to authenticated using (private.is_workspace_member() and created_by=(select auth.uid()));

create policy work_item_activity_member_select on public.work_item_activity
 for select to authenticated using (private.is_workspace_member());

create policy workbook_templates_member_select on public.workbook_templates
 for select to authenticated using (private.is_workspace_member());
create policy workbook_templates_member_insert on public.workbook_templates
 for insert to authenticated with check (private.is_workspace_member() and created_by=(select auth.uid()));
create policy workbook_templates_member_update on public.workbook_templates
 for update to authenticated using (private.is_workspace_member()) with check (private.is_workspace_member());
create policy workbook_templates_member_delete on public.workbook_templates
 for delete to authenticated using (private.is_workspace_member());

create policy workbook_template_columns_member_select on public.workbook_template_columns
 for select to authenticated using (private.is_workspace_member());
create policy workbook_template_columns_member_insert on public.workbook_template_columns
 for insert to authenticated with check (private.is_workspace_member());
create policy workbook_template_columns_member_update on public.workbook_template_columns
 for update to authenticated using (private.is_workspace_member()) with check (private.is_workspace_member());
create policy workbook_template_columns_member_delete on public.workbook_template_columns
 for delete to authenticated using (private.is_workspace_member());

create or replace function private.capture_workspace_activity()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
 item_id uuid;
 target_row uuid;
 actor uuid;
 before_data jsonb;
 after_data jsonb;
begin
 actor := auth.uid();
 if tg_op = 'DELETE' then before_data := to_jsonb(old); else before_data := null; end if;
 if tg_op = 'INSERT' then after_data := to_jsonb(new); else after_data := null; end if;
 if tg_op = 'UPDATE' then before_data := to_jsonb(old); after_data := to_jsonb(new); end if;
 if tg_table_name = 'work_items' then
   item_id := coalesce((after_data->>'id')::uuid,(before_data->>'id')::uuid);
 elsif tg_table_name = 'workbook_rows' then
   target_row := coalesce((after_data->>'id')::uuid,(before_data->>'id')::uuid);
   select s.work_item_id into item_id from public.workbook_rows r
   join public.workbooks b on b.id=r.workbook_id
   join public.work_item_spaces s on s.id=b.work_item_space_id where r.id=target_row;
 elsif tg_table_name in ('workbook_cells','workbook_row_sources','workbook_row_comments') then
   target_row := coalesce((after_data->>'row_id')::uuid,(before_data->>'row_id')::uuid);
   select s.work_item_id into item_id from public.workbook_rows r
   join public.workbooks b on b.id=r.workbook_id
   join public.work_item_spaces s on s.id=b.work_item_space_id where r.id=target_row;
 else return null;
 end if;
 if item_id is not null then
   insert into public.work_item_activity(work_item_id,row_id,actor_id,action,entity_type,entity_id,details)
   values (item_id,target_row,actor,lower(tg_op),tg_table_name,
     coalesce((after_data->>'id')::uuid,(before_data->>'id')::uuid),
     jsonb_build_object('before',before_data,'after',after_data));
 end if;
 if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function private.capture_workspace_activity() from public, anon, authenticated;

create trigger work_items_activity after insert or update or delete on public.work_items
 for each row execute function private.capture_workspace_activity();
create trigger workbook_rows_activity after insert or update or delete on public.workbook_rows
 for each row execute function private.capture_workspace_activity();
create trigger workbook_cells_activity after insert or update or delete on public.workbook_cells
 for each row execute function private.capture_workspace_activity();
create trigger workbook_row_sources_activity after insert or update or delete on public.workbook_row_sources
 for each row execute function private.capture_workspace_activity();
create trigger workbook_row_comments_activity after insert or delete on public.workbook_row_comments
 for each row execute function private.capture_workspace_activity();
