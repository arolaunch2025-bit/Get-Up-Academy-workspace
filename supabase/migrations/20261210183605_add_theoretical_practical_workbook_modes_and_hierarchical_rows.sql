-- Theoretical / practical workbook modes and hierarchical rows.
-- Applied to Supabase project uezowcgjenhblbjcghsf as migration 20261210183605.

alter table public.workbooks
  add column if not exists study_mode text not null default 'general',
  add column if not exists domain_key text;

alter table public.workbooks
  add constraint workbooks_study_mode_check
  check (study_mode in ('general', 'theoretical', 'practical'));

create unique index if not exists workbooks_domain_mode_unique
  on public.workbooks(work_item_space_id, domain_key, study_mode)
  where domain_key is not null
    and study_mode in ('theoretical', 'practical');

alter table public.workbook_rows
  add column if not exists parent_row_id uuid
  references public.workbook_rows(id) on delete cascade;

create index if not exists workbook_rows_parent_order_idx
  on public.workbook_rows(workbook_id, parent_row_id, row_order);

create or replace function private.guard_workbook_row_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent_workbook_id uuid;
begin
  if new.parent_row_id is null then return new; end if;
  if new.parent_row_id = new.id then
    raise exception 'Une fiche ne peut pas être son propre parent.';
  end if;

  select workbook_id into parent_workbook_id
  from public.workbook_rows where id = new.parent_row_id;

  if parent_workbook_id is null or parent_workbook_id <> new.workbook_id then
    raise exception 'La fiche parente doit appartenir au même classeur.';
  end if;

  if exists (
    with recursive descendants(id) as (
      select id from public.workbook_rows where parent_row_id = new.id
      union all
      select r.id from public.workbook_rows r
      join descendants d on r.parent_row_id = d.id
    )
    select 1 from descendants where id = new.parent_row_id
  ) then
    raise exception 'Boucle hiérarchique interdite.';
  end if;
  return new;
end;
$$;

drop trigger if exists workbook_rows_parent_guard on public.workbook_rows;
create trigger workbook_rows_parent_guard
before insert or update of parent_row_id, workbook_id
on public.workbook_rows
for each row execute function private.guard_workbook_row_parent();

alter table public.work_items
  add column if not exists is_archived boolean not null default false,
  add column if not exists consolidated_into_work_item_id uuid
  references public.work_items(id) on delete set null;

create index if not exists work_items_active_module_idx
  on public.work_items(module_key, created_at desc)
  where is_archived = false;

-- New missions receive a generic theoretical and practical workbook.
create or replace function private.ensure_work_item_study_books()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  space_id uuid;
begin
  insert into public.work_item_spaces(work_item_id, created_by)
  values (new.id, new.created_by)
  on conflict (work_item_id) do nothing;

  select id into space_id
  from public.work_item_spaces where work_item_id = new.id;

  if not exists (
    select 1 from public.workbooks
    where work_item_space_id = space_id
      and study_mode = 'theoretical' and domain_key is null
  ) then
    insert into public.workbooks
      (work_item_space_id, name, description, template_key, study_mode, created_by)
    values
      (space_id, 'Études théoriques',
       'Estimations, hypothèses et recherches documentaires.',
       'custom', 'theoretical', new.created_by);
  end if;

  if not exists (
    select 1 from public.workbooks
    where work_item_space_id = space_id
      and study_mode = 'practical' and domain_key is null
  ) then
    insert into public.workbooks
      (work_item_space_id, name, description, template_key, study_mode, created_by)
    values
      (space_id, 'Études pratiques',
       'Enquêtes, observations et constats de terrain.',
       'custom', 'practical', new.created_by);
  end if;
  return new;
end;
$$;

revoke all on function private.ensure_work_item_study_books() from public;
drop trigger if exists work_items_create_default_study_books on public.work_items;
create trigger work_items_create_default_study_books
after insert on public.work_items
for each row execute function private.ensure_work_item_study_books();
