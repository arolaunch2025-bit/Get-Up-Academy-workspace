-- Add archive, study-mode and hierarchical workbook support.
-- This migration is additive; it does not archive or merge existing work items.

alter table public.work_items
  add column if not exists is_archived boolean not null default false,
  add column if not exists consolidated_into_work_item_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'work_items_consolidated_into_work_item_id_fkey'
      and conrelid = 'public.work_items'::regclass
  ) then
    alter table public.work_items
      add constraint work_items_consolidated_into_work_item_id_fkey
      foreign key (consolidated_into_work_item_id)
      references public.work_items(id)
      on delete set null;
  end if;
end
$$;

create index if not exists work_items_active_created_idx
  on public.work_items (created_at desc)
  where is_archived = false;

create index if not exists work_items_consolidated_into_idx
  on public.work_items (consolidated_into_work_item_id)
  where consolidated_into_work_item_id is not null;

alter table public.workbooks
  add column if not exists study_mode text default 'general',
  add column if not exists domain_key text;

update public.workbooks set study_mode = 'general' where study_mode is null;
alter table public.workbooks alter column study_mode set default 'general';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'workbooks_study_mode_check'
      and conrelid = 'public.workbooks'::regclass
  ) then
    alter table public.workbooks
      add constraint workbooks_study_mode_check
      check (study_mode is null or study_mode in ('general', 'theoretical', 'practical'));
  end if;
end
$$;

create index if not exists workbooks_study_mode_idx
  on public.workbooks (work_item_space_id, domain_key, study_mode);

alter table public.workbook_rows
  add column if not exists parent_row_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'workbook_rows_parent_row_id_fkey'
      and conrelid = 'public.workbook_rows'::regclass
  ) then
    alter table public.workbook_rows
      add constraint workbook_rows_parent_row_id_fkey
      foreign key (parent_row_id)
      references public.workbook_rows(id)
      on delete set null;
  end if;
end
$$;

create index if not exists workbook_rows_parent_idx
  on public.workbook_rows (parent_row_id)
  where parent_row_id is not null;

create or replace function private.guard_workbook_row_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent_workbook_id uuid;
  ancestor_id uuid;
begin
  if new.parent_row_id is null then
    return new;
  end if;

  if new.parent_row_id = new.id then
    raise exception 'Une ligne ne peut pas être son propre parent.';
  end if;

  select workbook_id
    into parent_workbook_id
    from public.workbook_rows
    where id = new.parent_row_id;

  if parent_workbook_id is null then
    raise exception 'La ligne parente est introuvable.';
  end if;

  if parent_workbook_id <> new.workbook_id then
    raise exception 'La ligne parente doit appartenir au même classeur.';
  end if;

  ancestor_id := new.parent_row_id;
  while ancestor_id is not null loop
    if ancestor_id = new.id then
      raise exception 'La hiérarchie des lignes ne peut pas contenir de cycle.';
    end if;

    select parent_row_id
      into ancestor_id
      from public.workbook_rows
      where id = ancestor_id;
  end loop;

  return new;
end;
$$;

revoke all on function private.guard_workbook_row_parent() from public;

drop trigger if exists workbook_rows_guard_parent on public.workbook_rows;
create trigger workbook_rows_guard_parent
before insert or update of parent_row_id, workbook_id
on public.workbook_rows
for each row execute function private.guard_workbook_row_parent();

create or replace function private.create_default_study_workbooks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workbooks (
    work_item_space_id, name, template_key, study_mode, domain_key,
    sort_order, created_by
  )
  values
    (new.id, 'Études théoriques', 'custom', 'theoretical', null, 0, new.created_by),
    (new.id, 'Études pratiques', 'custom', 'practical', null, 1, new.created_by);

  return new;
end;
$$;

revoke all on function private.create_default_study_workbooks() from public;

drop trigger if exists work_item_spaces_create_default_study_workbooks
  on public.work_item_spaces;
create trigger work_item_spaces_create_default_study_workbooks
after insert on public.work_item_spaces
for each row execute function private.create_default_study_workbooks();

-- Backfill missing theoretical/practical workbooks without replacing existing workbooks.
insert into public.workbooks (
  work_item_space_id, name, template_key, study_mode, domain_key,
  sort_order, created_by
)
select s.id, 'Études théoriques', 'custom', 'theoretical', null, 0, s.created_by
from public.work_item_spaces s
where not exists (
  select 1 from public.workbooks w
  where w.work_item_space_id = s.id and w.study_mode = 'theoretical'
);

insert into public.workbooks (
  work_item_space_id, name, template_key, study_mode, domain_key,
  sort_order, created_by
)
select s.id, 'Études pratiques', 'custom', 'practical', null, 1, s.created_by
from public.work_item_spaces s
where not exists (
  select 1 from public.workbooks w
  where w.work_item_space_id = s.id and w.study_mode = 'practical'
);
